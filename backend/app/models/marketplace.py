from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


def _now():
    return datetime.now(timezone.utc)


class ProduceListing(Base):
    __tablename__ = "produce_listings"

    id: Mapped[int] = mapped_column(primary_key=True)
    seller_user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    seller_name: Mapped[str] = mapped_column(String(120))
    seller_role: Mapped[str] = mapped_column(String(30), default="farmer")  # farmer | fpo
    commodity: Mapped[str] = mapped_column(String(100), index=True)
    variety: Mapped[str] = mapped_column(String(100), default="Standard")
    quantity_quintals: Mapped[float] = mapped_column(Float)
    expected_price_per_quintal: Mapped[float] = mapped_column(Float)
    quality_grade: Mapped[str] = mapped_column(String(80), default="Grade A")
    harvest_date: Mapped[str] = mapped_column(String(60), default="Ready for pickup")
    district: Mapped[str] = mapped_column(String(80), index=True)
    taluka: Mapped[str] = mapped_column(String(80), default="")
    village: Mapped[str] = mapped_column(String(80), default="")
    contact_phone: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20), default="open")  # open | in_negotiation | sold
    provenance: Mapped[str] = mapped_column(String(20), default="USER_PROVIDED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class BuyerDemand(Base):
    __tablename__ = "buyer_demands"

    id: Mapped[int] = mapped_column(primary_key=True)
    buyer_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    buyer_name: Mapped[str] = mapped_column(String(120))
    buyer_type: Mapped[str] = mapped_column(String(30), default="retailer")  # retailer | hotel | restaurant | consumer | processor | fpo
    organization: Mapped[str] = mapped_column(String(140), default="")
    commodity: Mapped[str] = mapped_column(String(100), index=True)
    quantity_needed_quintals: Mapped[float] = mapped_column(Float)
    max_price_per_quintal: Mapped[float] = mapped_column(Float)
    preferred_district: Mapped[str] = mapped_column(String(80), index=True)
    delivery_window: Mapped[str] = mapped_column(String(80), default="Within 7 days")
    quality_requirements: Mapped[str] = mapped_column(String(160), default="Cleaned & graded")
    contact_phone: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20), default="open")  # open | fulfilled | closed
    provenance: Mapped[str] = mapped_column(String(20), default="USER_PROVIDED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class MarketplaceInquiry(Base):
    __tablename__ = "marketplace_inquiries"

    id: Mapped[int] = mapped_column(primary_key=True)
    listing_id: Mapped[int | None] = mapped_column(ForeignKey("produce_listings.id"), nullable=True, index=True)
    demand_id: Mapped[int | None] = mapped_column(ForeignKey("buyer_demands.id"), nullable=True, index=True)
    sender_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    sender_name: Mapped[str] = mapped_column(String(120))
    sender_role: Mapped[str] = mapped_column(String(30))
    offered_price_per_quintal: Mapped[float | None] = mapped_column(Float, nullable=True)
    quantity_quintals: Mapped[float | None] = mapped_column(Float, nullable=True)
    message: Mapped[str] = mapped_column(String(400), default="")
    contact_phone: Mapped[str] = mapped_column(String(30))
    status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | accepted | declined
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class InquiryMessage(Base):
    __tablename__ = "inquiry_messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    inquiry_id: Mapped[int] = mapped_column(ForeignKey("marketplace_inquiries.id"), index=True)
    sender_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    sender_name: Mapped[str] = mapped_column(String(120))
    sender_role: Mapped[str] = mapped_column(String(30))
    body: Mapped[str] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class MarketplaceOrder(Base):
    __tablename__ = "marketplace_orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    order_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    invoice_number: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    listing_id: Mapped[int | None] = mapped_column(ForeignKey("produce_listings.id"), nullable=True)
    demand_id: Mapped[int | None] = mapped_column(ForeignKey("buyer_demands.id"), nullable=True)
    inquiry_id: Mapped[int | None] = mapped_column(ForeignKey("marketplace_inquiries.id"), nullable=True)
    seller_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    seller_name: Mapped[str] = mapped_column(String(120))
    buyer_user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    buyer_name: Mapped[str] = mapped_column(String(120))
    buyer_type: Mapped[str] = mapped_column(String(30), default="retailer")
    commodity: Mapped[str] = mapped_column(String(100))
    variety: Mapped[str] = mapped_column(String(100), default="Standard")
    quantity_quintals: Mapped[float] = mapped_column(Float)
    unit_price_per_quintal: Mapped[float] = mapped_column(Float)
    transport_fee_inr: Mapped[float] = mapped_column(Float, default=0.0)
    total_amount_inr: Mapped[float] = mapped_column(Float)
    delivery_district: Mapped[str] = mapped_column(String(80))
    delivery_address: Mapped[str] = mapped_column(String(240), default="")
    tracking_status: Mapped[str] = mapped_column(String(30), default="confirmed")  # confirmed | packed | dispatched | in_transit | delivered | cancelled
    tracking_notes: Mapped[str] = mapped_column(String(300), default="Order confirmed by parties.")
    payment_status: Mapped[str] = mapped_column(String(20), default="pending")  # pending | paid
    provenance: Mapped[str] = mapped_column(String(20), default="USER_PROVIDED")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)
