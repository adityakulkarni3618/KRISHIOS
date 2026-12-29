from datetime import datetime, timezone
from typing import List, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, require_role
from app.core.provenance import Provenance
from app.db import get_db
from app.models import (
    BuyerDemand,
    InquiryMessage,
    MarketplaceInquiry,
    MarketplaceOrder,
    ProduceListing,
    User,
    UserRole,
)
from app.modules.market.adapter import market_service
from app.modules.market_linkage.demand_forecast import (
    LocalDemandForecastResponse,
    SupplyDemandMatchResponse,
    compute_local_demand_forecast,
    match_supply_and_demand,
)
from app.modules.market_linkage.food_processing import (
    ProcessingUnitProfile,
    list_processing_projects,
)
from app.modules.market_linkage.kisan_bazaar import (
    FarmProduceListing,
    list_bazaar_produce,
)
from app.modules.market_linkage.marketplace import (
    BuyerDemandCreate,
    BuyerDemandOut,
    DigitalInvoiceOut,
    InquiryCreate,
    InquiryMessageCreate,
    InquiryMessageOut,
    InquiryOut,
    InquiryStatusUpdate,
    InvoiceLineItem,
    OrderCreate,
    OrderOut,
    OrderTrackingUpdate,
    ProduceListingCreate,
    ProduceListingOut,
    ProduceListingStatusUpdate,
)

router = APIRouter(prefix="/market-linkage", tags=["direct-bazaar-food-processing"])


def _get_inquiry_participants(db: Session, inquiry: MarketplaceInquiry) -> tuple[int | None, ProduceListing | None, BuyerDemand | None]:
    lot = db.get(ProduceListing, inquiry.listing_id) if inquiry.listing_id is not None else None
    demand = db.get(BuyerDemand, inquiry.demand_id) if inquiry.demand_id is not None else None
    owner_user_id = lot.seller_user_id if lot is not None else (demand.buyer_user_id if demand is not None else None)
    return owner_user_id, lot, demand


def _check_inquiry_party(db: Session, inquiry: MarketplaceInquiry, user: User) -> tuple[int | None, ProduceListing | None, BuyerDemand | None]:
    owner_user_id, lot, demand = _get_inquiry_participants(db, inquiry)
    if user.role == UserRole.ADMIN.value:
        return owner_user_id, lot, demand
    if user.id not in {inquiry.sender_user_id, owner_user_id}:
        raise HTTPException(status_code=403, detail="Forbidden: you are not a party to this inquiry")
    return owner_user_id, lot, demand


def _check_order_party(order: MarketplaceOrder, user: User):
    if user.role == UserRole.ADMIN.value:
        return
    if user.id not in {order.seller_user_id, order.buyer_user_id}:
        raise HTTPException(status_code=403, detail="Forbidden: you are not a party to this order")


@router.get("/bazaar-listings", response_model=List[FarmProduceListing])
def get_bazaar_listings(district: Optional[str] = Query(None)):
    return list_bazaar_produce(district)


@router.get("/processing-profiles", response_model=List[ProcessingUnitProfile])
def get_processing_profiles():
    return list_processing_projects()


@router.get("/lots", response_model=List[ProduceListingOut])
def list_produce_lots(
    district: Optional[str] = Query(None),
    commodity: Optional[str] = Query(None),
    lot_status: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
):
    q = db.query(ProduceListing)
    if district:
        q = q.filter(ProduceListing.district.ilike(f"%{district.strip()}%"))
    if commodity:
        q = q.filter(ProduceListing.commodity.ilike(f"%{commodity.strip()}%"))
    if lot_status:
        q = q.filter(ProduceListing.status == lot_status.strip().lower())
    return q.order_by(ProduceListing.created_at.desc()).all()


@router.post("/lots", response_model=ProduceListingOut, status_code=status.HTTP_201_CREATED)
def create_produce_lot(
    body: ProduceListingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.FARMER.value, UserRole.FPO.value)),
):
    lot = ProduceListing(
        seller_user_id=current_user.id,
        seller_name=current_user.full_name or current_user.username,
        seller_role=current_user.role,
        provenance=Provenance.USER_PROVIDED.value,
        **body.model_dump(),
    )
    db.add(lot)
    db.commit()
    db.refresh(lot)
    return lot


@router.patch("/lots/{lot_id}/status", response_model=ProduceListingOut)
def update_produce_lot_status(
    lot_id: int,
    body: ProduceListingStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lot = db.get(ProduceListing, lot_id)
    if not lot:
        raise HTTPException(status_code=404, detail="Produce lot not found")
    if lot.seller_user_id != current_user.id and current_user.role != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Forbidden: only the lot owner can update status")
    lot.status = body.status
    db.commit()
    db.refresh(lot)
    return lot


@router.get("/demands", response_model=List[BuyerDemandOut])
def list_buyer_demands(
    district: Optional[str] = Query(None),
    commodity: Optional[str] = Query(None),
    buyer_type: Optional[str] = Query(None),
    demand_status: Optional[str] = Query(None, alias="status"),
    db: Session = Depends(get_db),
):
    q = db.query(BuyerDemand)
    if district:
        q = q.filter(BuyerDemand.preferred_district.ilike(f"%{district.strip()}%"))
    if commodity:
        q = q.filter(BuyerDemand.commodity.ilike(f"%{commodity.strip()}%"))
    if buyer_type:
        q = q.filter(BuyerDemand.buyer_type == buyer_type.strip().lower())
    if demand_status:
        q = q.filter(BuyerDemand.status == demand_status.strip().lower())
    return q.order_by(BuyerDemand.created_at.desc()).all()


@router.post("/demands", response_model=BuyerDemandOut, status_code=status.HTTP_201_CREATED)
def create_buyer_demand(
    body: BuyerDemandCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role(UserRole.BUYER.value, UserRole.FPO.value)),
):
    demand = BuyerDemand(
        buyer_user_id=current_user.id,
        buyer_name=current_user.full_name or current_user.username,
        provenance=Provenance.USER_PROVIDED.value,
        **body.model_dump(),
    )
    db.add(demand)
    db.commit()
    db.refresh(demand)
    return demand


@router.post("/inquiries", response_model=InquiryOut, status_code=status.HTTP_201_CREATED)
def create_marketplace_inquiry(
    body: InquiryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if (body.listing_id is None and body.demand_id is None) or (
        body.listing_id is not None and body.demand_id is not None
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Provide exactly one of listing_id or demand_id",
        )
    if body.listing_id is not None and not db.get(ProduceListing, body.listing_id):
        raise HTTPException(status_code=404, detail="Target produce lot not found")
    if body.demand_id is not None and not db.get(BuyerDemand, body.demand_id):
        raise HTTPException(status_code=404, detail="Target buyer demand not found")

    inquiry = MarketplaceInquiry(
        sender_user_id=current_user.id,
        sender_name=current_user.full_name or current_user.username,
        sender_role=current_user.role,
        **body.model_dump(),
    )
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    return inquiry


@router.get("/inquiries", response_model=List[InquiryOut])
def list_my_inquiries(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == UserRole.ADMIN.value:
        return db.query(MarketplaceInquiry).order_by(MarketplaceInquiry.created_at.desc()).all()

    my_lot_ids = [
        r[0]
        for r in db.query(ProduceListing.id)
        .filter(ProduceListing.seller_user_id == current_user.id)
        .all()
    ]
    my_demand_ids = [
        r[0]
        for r in db.query(BuyerDemand.id)
        .filter(BuyerDemand.buyer_user_id == current_user.id)
        .all()
    ]

    filters = [MarketplaceInquiry.sender_user_id == current_user.id]
    if my_lot_ids:
        filters.append(MarketplaceInquiry.listing_id.in_(my_lot_ids))
    if my_demand_ids:
        filters.append(MarketplaceInquiry.demand_id.in_(my_demand_ids))

    return (
        db.query(MarketplaceInquiry)
        .filter(or_(*filters))
        .order_by(MarketplaceInquiry.created_at.desc())
        .all()
    )


@router.patch("/inquiries/{inquiry_id}", response_model=InquiryOut)
def respond_to_inquiry(
    inquiry_id: int,
    body: InquiryStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inquiry = db.get(MarketplaceInquiry, inquiry_id)
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found")

    owner_user_id, lot, _ = _get_inquiry_participants(db, inquiry)
    if owner_user_id != current_user.id and current_user.role != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Forbidden: only the lot/demand owner can respond")

    inquiry.status = body.status
    if body.status == "accepted" and lot is not None and lot.status == "open":
        lot.status = "in_negotiation"
    db.commit()
    db.refresh(inquiry)
    return inquiry


@router.get("/inquiries/{inquiry_id}/messages", response_model=List[InquiryMessageOut])
def list_inquiry_messages(
    inquiry_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inquiry = db.get(MarketplaceInquiry, inquiry_id)
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    _check_inquiry_party(db, inquiry, current_user)
    return (
        db.query(InquiryMessage)
        .filter(InquiryMessage.inquiry_id == inquiry_id)
        .order_by(InquiryMessage.created_at.asc(), InquiryMessage.id.asc())
        .all()
    )


@router.post("/inquiries/{inquiry_id}/messages", response_model=InquiryMessageOut, status_code=status.HTTP_201_CREATED)
def post_inquiry_message(
    inquiry_id: int,
    body: InquiryMessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    inquiry = db.get(MarketplaceInquiry, inquiry_id)
    if not inquiry:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    _check_inquiry_party(db, inquiry, current_user)
    msg = InquiryMessage(
        inquiry_id=inquiry.id,
        sender_user_id=current_user.id,
        sender_name=current_user.full_name or current_user.username,
        sender_role=current_user.role,
        body=body.body,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg


@router.post("/orders", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_marketplace_order(
    body: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    lot = db.get(ProduceListing, body.listing_id) if body.listing_id is not None else None
    demand = db.get(BuyerDemand, body.demand_id) if body.demand_id is not None else None
    inquiry = db.get(MarketplaceInquiry, body.inquiry_id) if body.inquiry_id is not None else None

    if inquiry is not None:
        owner_id, inq_lot, inq_dem = _check_inquiry_party(db, inquiry, current_user)
        if inquiry.status != "accepted":
            raise HTTPException(status_code=400, detail="Order can only be placed from an accepted inquiry")
        lot = lot or inq_lot
        demand = demand or inq_dem
        if lot is not None:
            seller_user_id = lot.seller_user_id or owner_id or current_user.id
            seller_name = lot.seller_name
            buyer_user_id = inquiry.sender_user_id
            buyer_name = inquiry.sender_name
            commodity = lot.commodity
            variety = lot.variety
            qty = body.quantity_quintals or inquiry.quantity_quintals or lot.quantity_quintals
            unit_price = body.unit_price_per_quintal or inquiry.offered_price_per_quintal or lot.expected_price_per_quintal
        elif demand is not None:
            seller_user_id = inquiry.sender_user_id
            seller_name = inquiry.sender_name
            buyer_user_id = demand.buyer_user_id
            buyer_name = demand.organization or demand.buyer_name
            commodity = demand.commodity
            variety = "Standard"
            qty = body.quantity_quintals or inquiry.quantity_quintals or demand.quantity_needed_quintals
            unit_price = body.unit_price_per_quintal or inquiry.offered_price_per_quintal or demand.max_price_per_quintal
        else:
            raise HTTPException(status_code=400, detail="Inquiry has no target listing or demand")
    elif lot is not None:
        if lot.seller_user_id is None:
            raise HTTPException(status_code=400, detail="Cannot create live order on unowned reference listing")
        seller_user_id = lot.seller_user_id
        seller_name = lot.seller_name
        buyer_user_id = current_user.id
        buyer_name = current_user.full_name or current_user.username
        commodity = lot.commodity
        variety = lot.variety
        qty = body.quantity_quintals or lot.quantity_quintals
        unit_price = body.unit_price_per_quintal or lot.expected_price_per_quintal
    else:
        raise HTTPException(status_code=422, detail="Provide inquiry_id or listing_id to create an order")

    subtotal = round(qty * unit_price, 2)
    total_amount = round(subtotal + body.transport_fee_inr, 2)
    year_str = datetime.now(timezone.utc).strftime("%Y")
    short_code = uuid.uuid4().hex[:6].upper()

    order = MarketplaceOrder(
        order_number=f"ORD-{year_str}-{short_code}",
        invoice_number=f"INV-{year_str}-{short_code}",
        listing_id=lot.id if lot else None,
        demand_id=demand.id if demand else None,
        inquiry_id=inquiry.id if inquiry else None,
        seller_user_id=seller_user_id,
        seller_name=seller_name,
        buyer_user_id=buyer_user_id,
        buyer_name=buyer_name,
        buyer_type=demand.buyer_type if demand else body.buyer_type,
        commodity=commodity,
        variety=variety,
        quantity_quintals=qty,
        unit_price_per_quintal=unit_price,
        transport_fee_inr=body.transport_fee_inr,
        total_amount_inr=total_amount,
        delivery_district=body.delivery_district,
        delivery_address=body.delivery_address or f"{body.delivery_district} Delivery Hub",
        provenance=Provenance.USER_PROVIDED.value,
    )
    if lot is not None and qty >= lot.quantity_quintals:
        lot.status = "sold"
    if demand is not None and qty >= demand.quantity_needed_quintals:
        demand.status = "fulfilled"

    db.add(order)
    db.commit()
    db.refresh(order)
    return order


@router.get("/orders", response_model=List[OrderOut])
def list_my_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(MarketplaceOrder)
    if current_user.role != UserRole.ADMIN.value:
        q = q.filter(
            or_(
                MarketplaceOrder.seller_user_id == current_user.id,
                MarketplaceOrder.buyer_user_id == current_user.id,
            )
        )
    return q.order_by(MarketplaceOrder.created_at.desc()).all()


@router.patch("/orders/{order_id}/tracking", response_model=OrderOut)
def update_order_tracking(
    order_id: int,
    body: OrderTrackingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.get(MarketplaceOrder, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    _check_order_party(order, current_user)
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(order, k, v)
    db.commit()
    db.refresh(order)
    return order


@router.get("/orders/{order_id}/invoice", response_model=DigitalInvoiceOut)
def get_order_digital_invoice(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.get(MarketplaceOrder, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    _check_order_party(order, current_user)

    subtotal = round(order.quantity_quintals * order.unit_price_per_quintal, 2)
    # Typical APMC commission + mandi cess saved (~6% on farm-gate direct sales)
    saved_commission = round(subtotal * 0.06, 2)
    return DigitalInvoiceOut(
        invoice_number=order.invoice_number,
        order_number=order.order_number,
        issued_at=order.created_at,
        seller_name=order.seller_name,
        buyer_name=order.buyer_name,
        buyer_type=order.buyer_type,
        delivery_district=order.delivery_district,
        delivery_address=order.delivery_address,
        line_items=[
            InvoiceLineItem(
                description=f"{order.commodity} ({order.variety}) - Direct Farm-Gate Supply",
                quantity_quintals=order.quantity_quintals,
                unit_price_per_quintal=order.unit_price_per_quintal,
                line_total_inr=subtotal,
            )
        ],
        subtotal_inr=subtotal,
        transport_fee_inr=order.transport_fee_inr,
        total_payable_inr=order.total_amount_inr,
        estimated_middleman_commission_saved_inr=saved_commission,
        payment_status=order.payment_status,
        tracking_status=order.tracking_status,
    )


@router.get("/matches", response_model=SupplyDemandMatchResponse)
def get_local_supply_demand_matches(
    commodity: Optional[str] = Query(None),
    district: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    lots = db.query(ProduceListing).filter(ProduceListing.status != "sold").all()
    demands = db.query(BuyerDemand).filter(BuyerDemand.status == "open").all()
    return match_supply_and_demand(lots=lots, demands=demands, commodity=commodity, district=district)


@router.get("/demand-forecast", response_model=LocalDemandForecastResponse)
def get_local_demand_forecast(
    commodity: str = Query(default="Onion"),
    district: str = Query(default="Nashik"),
    db: Session = Depends(get_db),
):
    lots = db.query(ProduceListing).filter(ProduceListing.status != "sold").all()
    demands = db.query(BuyerDemand).filter(BuyerDemand.status == "open").all()

    mkt = market_service.query_prices(commodity=commodity, district=district if district.lower() != "all" else None)
    if not mkt.records:
        mkt = market_service.query_prices(commodity=commodity)
    ref_price = mkt.records[0].modal_price if mkt.records else None

    return compute_local_demand_forecast(
        commodity=commodity,
        district=district,
        lots=lots,
        demands=demands,
        reference_modal_price=ref_price,
    )
