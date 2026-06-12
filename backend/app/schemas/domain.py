from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.domain import EquivalenceTier, LinkType, ProductFamily, TopologyNodeRole, UserRole


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginRequest(BaseModel):
    email: str
    password: str


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    role: UserRole


class ProductBase(BaseModel):
    reference: str
    name: str
    family: ProductFamily
    category: str
    subcategory: str | None = None
    description: str = ""
    indicative_price: float | None = None
    release_date: date | None = None
    status: str = "active"
    specs: dict[str, Any] = Field(default_factory=dict)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(BaseModel):
    name: str | None = None
    family: ProductFamily | None = None
    category: str | None = None
    subcategory: str | None = None
    description: str | None = None
    indicative_price: float | None = None
    release_date: date | None = None
    status: str | None = None
    specs: dict[str, Any] | None = None


class ProductRead(ProductBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class ProductSearchParams(BaseModel):
    q: str | None = None
    family: ProductFamily | None = None
    category: str | None = None
    subcategory: str | None = None
    min_ports: int | None = None
    poe: bool | None = None
    min_poe_budget: float | None = None
    min_sfp: int | None = None
    min_sfp_plus: int | None = None
    min_10g_ports: int | None = None
    wifi_standard: str | None = None
    mounting: str | None = None
    indoor_outdoor: Literal["indoor", "outdoor"] | None = None
    rackable: bool | None = None
    fanless: bool | None = None
    layer3: bool | None = None


class CompetitorProductBase(BaseModel):
    brand: str
    reference: str
    description: str = ""
    specs: dict[str, Any] = Field(default_factory=dict)


class CompetitorProductCreate(CompetitorProductBase):
    equivalences: list["EquivalenceCreate"] = Field(default_factory=list)


class CompetitorProductRead(CompetitorProductBase):
    model_config = ConfigDict(from_attributes=True)

    id: int


class EquivalenceCreate(BaseModel):
    omada_product_id: int
    tier: EquivalenceTier
    rationale: str = ""


class EquivalenceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tier: EquivalenceTier
    rationale: str
    omada_product: ProductRead


class CompetitorMatchRead(CompetitorProductRead):
    equivalences: list[EquivalenceRead]


class TopologyNode(BaseModel):
    id: str
    role: TopologyNodeRole
    product_id: int | None = None
    label: str
    x: float | None = None
    y: float | None = None
    metadata: dict[str, Any] = Field(default_factory=dict)


class TopologyLink(BaseModel):
    id: str
    source: str
    target: str
    type: LinkType
    label: str | None = None
    source_port: str | None = None
    target_port: str | None = None
    speed_mbps: float | None = None
    medium: Literal["copper", "fiber"] | None = None
    compatibility: Literal["ok", "warning", "incompatible", "forced"] | None = None
    warnings: list[str] = Field(default_factory=list)
    manual: bool = False


class TopologyGraph(BaseModel):
    nodes: list[TopologyNode] = Field(default_factory=list)
    links: list[TopologyLink] = Field(default_factory=list)


class TopologyBase(BaseModel):
    name: str
    customer: str | None = None
    description: str = ""
    graph: TopologyGraph = Field(default_factory=TopologyGraph)


class TopologyCreate(TopologyBase):
    pass


class TopologyUpdate(BaseModel):
    name: str | None = None
    customer: str | None = None
    description: str | None = None
    graph: TopologyGraph | None = None


class TopologyRead(TopologyBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class PoeLine(BaseModel):
    product_id: int
    reference: str
    quantity: int
    watts_each: float
    watts_total: float


class PoeResult(BaseModel):
    required_watts: float
    available_watts: float
    remaining_watts: float
    margin_percent: float
    status: Literal["ok", "warning", "over_budget"]
    lines: list[PoeLine]
    recommended_switches: list[ProductRead]


class BomLine(BaseModel):
    product_id: int | None = None
    reference: str
    description: str
    quantity: int
    unit_price: float | None = None
    total_price: float | None = None


class BomResult(BaseModel):
    topology_id: int | None = None
    lines: list[BomLine]
    total_price: float | None = None


CompetitorProductCreate.model_rebuild()
