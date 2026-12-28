"""Database-backed Farmer, FPO & Buyer Marketplace schemas, orders & digital invoices."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.core.provenance import Provenance

BuyerType = Literal["retailer", "hotel", "restaurant", "consumer", "processor", "fpo"]
OrderTrackingStatus = Literal["confirmed", "packed", "dispatched", "in_transit", "delivered", "cancelled"]
PaymentStatus = Literal["pending", "paid"]


class ProduceListingCreate(BaseModel):
    commodity: str = Field(min_length=2, max_length=100)
    variety: str = Field(default="Standard", max_length=100)
    quantity_quintals: float = Field(gt=0, le=100000)
    expected_price_per_quintal: float = Field(gt=0, le=1000000)
    quality_grade: str = Field(default="Grade A", max_length=80)
    harvest_date: str = Field(default="Ready for pickup", max_length=60)
    district: str = Field(min_length=2, max_length=80)
    taluka: str = Field(default="", max_length=80)
    village: str = Field(default="", max_length=80)
    contact_phone: str = Field(min_length=6, max_length=30)


class ProduceListingStatusUpdate(BaseModel):
    status: Literal["open", "in_negotiation", "sold"]


class ProduceListingOut(BaseModel):
    id: int
    seller_user_id: int | None = None
    seller_name: str
    seller_role: str
    commodity: str
    variety: str
    quantity_quintals: float
    expected_price_per_quintal: float
    quality_grade: str
    harvest_date: str
    district: str
    taluka: str
    village: str
    contact_phone: str
    status: str
    provenance: Provenance
    created_at: datetime
    model_config = {"from_attributes": True}


class BuyerDemandCreate(BaseModel):
    buyer_type: BuyerType = "retailer"
    organization: str = Field(default="", max_length=140)
    commodity: str = Field(min_length=2, max_length=100)
    quantity_needed_quintals: float = Field(gt=0, le=500000)
    max_price_per_quintal: float = Field(gt=0, le=1000000)
    preferred_district: str = Field(min_length=2, max_length=80)
    delivery_window: str = Field(default="Within 7 days", max_length=80)
    quality_requirements: str = Field(default="Cleaned & graded", max_length=160)
    contact_phone: str = Field(min_length=6, max_length=30)


class BuyerDemandOut(BaseModel):
    id: int
    buyer_user_id: int
    buyer_name: str
    buyer_type: str
    organization: str
    commodity: str
    quantity_needed_quintals: float
    max_price_per_quintal: float
    preferred_district: str
    delivery_window: str
    quality_requirements: str
    contact_phone: str
    status: str
    provenance: Provenance
    created_at: datetime
    model_config = {"from_attributes": True}


class InquiryCreate(BaseModel):
    listing_id: int | None = None
    demand_id: int | None = None
    offered_price_per_quintal: float | None = Field(default=None, gt=0)
    quantity_quintals: float | None = Field(default=None, gt=0)
    message: str = Field(default="", max_length=400)
    contact_phone: str = Field(min_length=6, max_length=30)


class InquiryStatusUpdate(BaseModel):
    status: Literal["pending", "accepted", "declined"]


class InquiryOut(BaseModel):
    id: int
    listing_id: int | None = None
    demand_id: int | None = None
    sender_user_id: int
    sender_name: str
    sender_role: str
    offered_price_per_quintal: float | None = None
    quantity_quintals: float | None = None
    message: str
    contact_phone: str
    status: str
    created_at: datetime
    model_config = {"from_attributes": True}


class InquiryMessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=500)


class InquiryMessageOut(BaseModel):
    id: int
    inquiry_id: int
    sender_user_id: int
    sender_name: str
    sender_role: str
    body: str
    created_at: datetime
    model_config = {"from_attributes": True}


class OrderCreate(BaseModel):
    inquiry_id: int | None = None
    listing_id: int | None = None
    demand_id: int | None = None
    buyer_type: BuyerType = "retailer"
    quantity_quintals: float | None = Field(default=None, gt=0, le=500000)
    unit_price_per_quintal: float | None = Field(default=None, gt=0, le=1000000)
    transport_fee_inr: float = Field(default=0.0, ge=0, le=500000)
    delivery_district: str = Field(default="Nashik", min_length=2, max_length=80)
    delivery_address: str = Field(default="", max_length=240)


class OrderTrackingUpdate(BaseModel):
    tracking_status: OrderTrackingStatus | None = None
    tracking_notes: str | None = Field(default=None, max_length=300)
    payment_status: PaymentStatus | None = None


class OrderOut(BaseModel):
    id: int
    order_number: str
    invoice_number: str
    listing_id: int | None = None
    demand_id: int | None = None
    inquiry_id: int | None = None
    seller_user_id: int
    seller_name: str
    buyer_user_id: int
    buyer_name: str
    buyer_type: str
    commodity: str
    variety: str
    quantity_quintals: float
    unit_price_per_quintal: float
    transport_fee_inr: float
    total_amount_inr: float
    delivery_district: str
    delivery_address: str
    tracking_status: str
    tracking_notes: str
    payment_status: str
    provenance: Provenance
    created_at: datetime
    updated_at: datetime
    model_config = {"from_attributes": True}


class InvoiceLineItem(BaseModel):
    description: str
    quantity_quintals: float
    unit_price_per_quintal: float
    line_total_inr: float


class DigitalInvoiceOut(BaseModel):
    invoice_number: str
    order_number: str
    issued_at: datetime
    seller_name: str
    buyer_name: str
    buyer_type: str
    delivery_district: str
    delivery_address: str
    line_items: list[InvoiceLineItem]
    subtotal_inr: float
    transport_fee_inr: float
    gst_rate_pct: float = 0.0
    tax_note: str = "Unprocessed agricultural produce GST-exempt; 0% intermediary APMC commission."
    total_payable_inr: float
    estimated_middleman_commission_saved_inr: float
    payment_status: str
    tracking_status: str
    provenance: Provenance = Provenance.USER_PROVIDED
    calculations_provenance: Provenance = Provenance.ESTIMATED
