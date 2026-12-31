"""initial_schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-31
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("username", sa.String(length=80), nullable=False),
        sa.Column("email", sa.String(length=120), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("role", sa.String(length=30), nullable=False, server_default="farmer"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_username", "users", ["username"], unique=True)
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "farmers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("preferred_language", sa.String(length=2), nullable=False, server_default="mr"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "farms",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("farmer_id", sa.Integer(), sa.ForeignKey("farmers.id"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("area_hectares", sa.Float(), nullable=False),
        sa.Column("state", sa.String(length=60), nullable=False, server_default="Maharashtra"),
        sa.Column("district", sa.String(length=80), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=True),
        sa.Column("longitude", sa.Float(), nullable=True),
        sa.Column("irrigation_source", sa.String(length=60), nullable=True),
    )

    op.create_table(
        "soil_tests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=False),
        sa.Column("tested_on", sa.Date(), nullable=False),
        sa.Column("ph", sa.Float(), nullable=True),
        sa.Column("organic_carbon_pct", sa.Float(), nullable=True),
        sa.Column("lab_name", sa.String(length=120), nullable=True),
        sa.Column("provenance", sa.String(length=20), nullable=False, server_default="USER_PROVIDED"),
    )

    op.create_table(
        "crop_cycles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=True),
        sa.Column("crop_name", sa.String(length=100), nullable=False),
        sa.Column("season", sa.String(length=30), nullable=False, server_default="Kharif"),
        sa.Column("year", sa.Integer(), nullable=False, server_default="2026"),
        sa.Column("area_hectares", sa.Float(), nullable=False, server_default="1.0"),
        sa.Column("expected_yield_qtl_per_ha", sa.Float(), nullable=False, server_default="20.0"),
        sa.Column("expected_price_per_qtl", sa.Float(), nullable=False, server_default="4000.0"),
        sa.Column("actual_yield_qtl", sa.Float(), nullable=True),
        sa.Column("actual_revenue_inr", sa.Float(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_crop_cycles_user_id", "crop_cycles", ["user_id"])

    op.create_table(
        "crop_expenses",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("cycle_id", sa.Integer(), sa.ForeignKey("crop_cycles.id"), nullable=False),
        sa.Column("category", sa.String(length=30), nullable=False),
        sa.Column("description", sa.String(length=240), nullable=False, server_default=""),
        sa.Column("amount_inr", sa.Float(), nullable=False),
        sa.Column("expense_date", sa.Date(), nullable=False),
        sa.Column("provenance", sa.String(length=20), nullable=False, server_default="USER_PROVIDED"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_crop_expenses_cycle_id", "crop_expenses", ["cycle_id"])

    op.create_table(
        "produce_listings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("seller_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("seller_name", sa.String(length=120), nullable=False),
        sa.Column("seller_role", sa.String(length=30), nullable=False, server_default="farmer"),
        sa.Column("commodity", sa.String(length=100), nullable=False),
        sa.Column("variety", sa.String(length=100), nullable=False, server_default="Standard"),
        sa.Column("quantity_quintals", sa.Float(), nullable=False),
        sa.Column("expected_price_per_quintal", sa.Float(), nullable=False),
        sa.Column("quality_grade", sa.String(length=80), nullable=False, server_default="Grade A"),
        sa.Column("harvest_date", sa.String(length=60), nullable=False, server_default="Ready for pickup"),
        sa.Column("district", sa.String(length=80), nullable=False),
        sa.Column("taluka", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("village", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("contact_phone", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
        sa.Column("provenance", sa.String(length=20), nullable=False, server_default="USER_PROVIDED"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_produce_listings_commodity", "produce_listings", ["commodity"])
    op.create_index("ix_produce_listings_district", "produce_listings", ["district"])

    op.create_table(
        "buyer_demands",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("buyer_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("buyer_name", sa.String(length=120), nullable=False),
        sa.Column("buyer_type", sa.String(length=30), nullable=False, server_default="retailer"),
        sa.Column("organization", sa.String(length=140), nullable=False, server_default=""),
        sa.Column("commodity", sa.String(length=100), nullable=False),
        sa.Column("quantity_needed_quintals", sa.Float(), nullable=False),
        sa.Column("max_price_per_quintal", sa.Float(), nullable=False),
        sa.Column("preferred_district", sa.String(length=80), nullable=False),
        sa.Column("delivery_window", sa.String(length=80), nullable=False, server_default="Within 7 days"),
        sa.Column("quality_requirements", sa.String(length=160), nullable=False, server_default="Cleaned & graded"),
        sa.Column("contact_phone", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
        sa.Column("provenance", sa.String(length=20), nullable=False, server_default="USER_PROVIDED"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "marketplace_inquiries",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("listing_id", sa.Integer(), sa.ForeignKey("produce_listings.id"), nullable=True),
        sa.Column("demand_id", sa.Integer(), sa.ForeignKey("buyer_demands.id"), nullable=True),
        sa.Column("sender_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("sender_name", sa.String(length=120), nullable=False),
        sa.Column("sender_role", sa.String(length=30), nullable=False),
        sa.Column("offered_price_per_quintal", sa.Float(), nullable=True),
        sa.Column("quantity_quintals", sa.Float(), nullable=True),
        sa.Column("message", sa.String(length=400), nullable=False, server_default=""),
        sa.Column("contact_phone", sa.String(length=30), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "inquiry_messages",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("inquiry_id", sa.Integer(), sa.ForeignKey("marketplace_inquiries.id"), nullable=False),
        sa.Column("sender_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("sender_name", sa.String(length=120), nullable=False),
        sa.Column("sender_role", sa.String(length=30), nullable=False),
        sa.Column("body", sa.String(length=500), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "marketplace_orders",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("order_number", sa.String(length=40), nullable=False),
        sa.Column("invoice_number", sa.String(length=40), nullable=False),
        sa.Column("listing_id", sa.Integer(), sa.ForeignKey("produce_listings.id"), nullable=True),
        sa.Column("demand_id", sa.Integer(), sa.ForeignKey("buyer_demands.id"), nullable=True),
        sa.Column("inquiry_id", sa.Integer(), sa.ForeignKey("marketplace_inquiries.id"), nullable=True),
        sa.Column("seller_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("seller_name", sa.String(length=120), nullable=False),
        sa.Column("buyer_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("buyer_name", sa.String(length=120), nullable=False),
        sa.Column("buyer_type", sa.String(length=30), nullable=False, server_default="retailer"),
        sa.Column("commodity", sa.String(length=100), nullable=False),
        sa.Column("variety", sa.String(length=100), nullable=False, server_default="Standard"),
        sa.Column("quantity_quintals", sa.Float(), nullable=False),
        sa.Column("unit_price_per_quintal", sa.Float(), nullable=False),
        sa.Column("transport_fee_inr", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("total_amount_inr", sa.Float(), nullable=False),
        sa.Column("delivery_district", sa.String(length=80), nullable=False),
        sa.Column("delivery_address", sa.String(length=240), nullable=False, server_default=""),
        sa.Column("tracking_status", sa.String(length=30), nullable=False, server_default="confirmed"),
        sa.Column("tracking_notes", sa.String(length=300), nullable=False, server_default="Order confirmed by parties."),
        sa.Column("payment_status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("provenance", sa.String(length=20), nullable=False, server_default="USER_PROVIDED"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_marketplace_orders_order_number", "marketplace_orders", ["order_number"], unique=True)
    op.create_index("ix_marketplace_orders_invoice_number", "marketplace_orders", ["invoice_number"], unique=True)

    op.create_table(
        "weather_alert_subscriptions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=True),
        sa.Column("district", sa.String(length=80), nullable=False),
        sa.Column("crop_name", sa.String(length=80), nullable=False, server_default="General"),
        sa.Column("rain_threshold_mm", sa.Float(), nullable=False, server_default="10.0"),
        sa.Column("heat_threshold_c", sa.Float(), nullable=False, server_default="38.0"),
        sa.Column("wind_threshold_kmh", sa.Float(), nullable=False, server_default="15.0"),
        sa.Column("humidity_fungal_pct", sa.Float(), nullable=False, server_default="80.0"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "input_pool_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("creator_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("fpo_or_organizer_name", sa.String(length=120), nullable=False),
        sa.Column("district", sa.String(length=80), nullable=False),
        sa.Column("input_type", sa.String(length=40), nullable=False),
        sa.Column("item_name", sa.String(length=140), nullable=False),
        sa.Column("unit_label", sa.String(length=40), nullable=False, server_default="50kg Bag"),
        sa.Column("target_quantity_units", sa.Float(), nullable=False),
        sa.Column("committed_units", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("retail_price_per_unit_inr", sa.Float(), nullable=False),
        sa.Column("pooled_target_price_inr", sa.Float(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="open"),
        sa.Column("provenance", sa.String(length=20), nullable=False, server_default="USER_PROVIDED"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "input_pool_contributions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("pool_id", sa.Integer(), sa.ForeignKey("input_pool_requests.id"), nullable=False),
        sa.Column("farmer_user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("farmer_name", sa.String(length=120), nullable=False),
        sa.Column("units_pledged", sa.Float(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "iot_devices",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("farm_id", sa.Integer(), sa.ForeignKey("farms.id"), nullable=True),
        sa.Column("device_uid", sa.String(length=80), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("sensor_type", sa.String(length=40), nullable=False, server_default="soil_moisture"),
        sa.Column("district", sa.String(length=80), nullable=False, server_default="Nashik"),
        sa.Column("api_key_hash", sa.String(length=128), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_iot_devices_device_uid", "iot_devices", ["device_uid"], unique=True)

    op.create_table(
        "iot_readings",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("device_id", sa.Integer(), sa.ForeignKey("iot_devices.id"), nullable=False),
        sa.Column("soil_moisture_pct", sa.Float(), nullable=True),
        sa.Column("soil_temp_c", sa.Float(), nullable=True),
        sa.Column("ec_ds_m", sa.Float(), nullable=True),
        sa.Column("tank_level_pct", sa.Float(), nullable=True),
        sa.Column("pump_running", sa.Boolean(), nullable=True),
        sa.Column("battery_pct", sa.Float(), nullable=True),
        sa.Column("provenance", sa.String(length=20), nullable=False, server_default="USER_PROVIDED"),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    for table in (
        "iot_readings",
        "iot_devices",
        "input_pool_contributions",
        "input_pool_requests",
        "weather_alert_subscriptions",
        "marketplace_orders",
        "inquiry_messages",
        "marketplace_inquiries",
        "buyer_demands",
        "produce_listings",
        "crop_expenses",
        "crop_cycles",
        "soil_tests",
        "farms",
        "farmers",
        "users",
    ):
        op.drop_table(table)
