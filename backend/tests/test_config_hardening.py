"""Tests for KRISHIOS configuration hardening, CORS parsing, and security guards."""
import pytest

from app.core.config import DEFAULT_DEV_JWT_SECRET, Settings


def test_cors_origin_parsing():
    assert Settings(cors_origins="*").cors_origin_list() == ["*"]
    parsed = Settings(cors_origins="https://krishios.app/, http://localhost:3000 ").cors_origin_list()
    assert parsed == ["https://krishios.app", "http://localhost:3000"]


def test_runtime_security_validation_blocks_default_secret_in_production():
    dev_warnings = Settings(environment="development", jwt_secret=DEFAULT_DEV_JWT_SECRET).validate_runtime_security()
    assert len(dev_warnings) >= 1

    prod_bad = Settings(environment="production", jwt_secret=DEFAULT_DEV_JWT_SECRET)
    with pytest.raises(RuntimeError):
        prod_bad.validate_runtime_security()

    prod_ok = Settings(
        environment="production",
        jwt_secret="x" * 32,
        cors_origins="https://krishios.in",
    )
    assert prod_ok.validate_runtime_security() == []
