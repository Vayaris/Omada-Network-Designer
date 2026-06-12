from datetime import date, datetime
from enum import Enum

from sqlalchemy import Boolean, Date, DateTime, Enum as SAEnum, Float, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class ProductFamily(str, Enum):
    router = "router"
    switch = "switch"
    access_point = "access_point"
    gpon = "gpon"
    controller = "controller"
    accessory = "accessory"


class UserRole(str, Enum):
    admin = "admin"
    user = "user"


class EquivalenceTier(str, Enum):
    direct = "direct"
    superior = "superior"
    economic = "economic"


class LinkType(str, Enum):
    copper_1g = "copper_1g"
    copper_2_5g = "copper_2_5g"
    copper_10g = "copper_10g"
    fiber_1g = "fiber_1g"
    fiber_10g = "fiber_10g"
    fiber_25g = "fiber_25g"


class TopologyNodeRole(str, Enum):
    internet = "internet"
    wan = "wan"
    router = "router"
    core = "core"
    distribution = "distribution"
    access = "access"
    ap = "ap"
    client = "client"
    controller = "controller"
    gpon = "gpon"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(SAEnum(UserRole), default=UserRole.user)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    reference: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(180))
    family: Mapped[ProductFamily] = mapped_column(SAEnum(ProductFamily), index=True)
    category: Mapped[str] = mapped_column(String(120), index=True)
    subcategory: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    indicative_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    release_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(60), default="active")
    specs: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class CompetitorProduct(Base):
    __tablename__ = "competitor_products"
    __table_args__ = (UniqueConstraint("brand", "reference", name="uq_competitor_brand_reference"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    brand: Mapped[str] = mapped_column(String(120), index=True)
    reference: Mapped[str] = mapped_column(String(160), index=True)
    description: Mapped[str] = mapped_column(Text, default="")
    specs: Mapped[dict] = mapped_column(JSON, default=dict)
    equivalences: Mapped[list["ProductEquivalence"]] = relationship(back_populates="competitor", cascade="all, delete-orphan")


class ProductEquivalence(Base):
    __tablename__ = "product_equivalences"

    id: Mapped[int] = mapped_column(primary_key=True)
    competitor_id: Mapped[int] = mapped_column(ForeignKey("competitor_products.id", ondelete="CASCADE"))
    omada_product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"))
    tier: Mapped[EquivalenceTier] = mapped_column(SAEnum(EquivalenceTier), index=True)
    rationale: Mapped[str] = mapped_column(Text, default="")

    competitor: Mapped[CompetitorProduct] = relationship(back_populates="equivalences")
    omada_product: Mapped[Product] = relationship()


class Topology(Base):
    __tablename__ = "topologies"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(180), index=True)
    customer: Mapped[str | None] = mapped_column(String(180), nullable=True)
    description: Mapped[str] = mapped_column(Text, default="")
    graph: Mapped[dict] = mapped_column(JSON, default=dict)
    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    action: Mapped[str] = mapped_column(String(120))
    entity: Mapped[str] = mapped_column(String(120))
    entity_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
