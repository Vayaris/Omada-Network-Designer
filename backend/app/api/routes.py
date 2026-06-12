from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import PlainTextResponse
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_current_user, require_admin
from app.core.security import create_access_token, verify_password
from app.db.session import get_db
from app.models.domain import CompetitorProduct, Product, ProductEquivalence, Topology, User
from app.schemas.domain import (
    BomResult,
    CompetitorMatchRead,
    CompetitorProductCreate,
    LoginRequest,
    PoeResult,
    ProductCreate,
    ProductRead,
    ProductSearchParams,
    ProductUpdate,
    Token,
    TopologyCreate,
    TopologyGraph,
    TopologyRead,
    TopologyUpdate,
    UserRead,
)
from app.services.catalog import bom_to_csv, calculate_poe, find_equivalences, generate_bom, graph_to_drawio, search_products, topology_products

router = APIRouter(prefix="/api/v1")


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/auth/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> Token:
    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Identifiants invalides")
    return Token(access_token=create_access_token(user.email))


@router.get("/auth/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.get("/products", response_model=list[ProductRead])
def list_products(
    q: str | None = None,
    family: str | None = None,
    category: str | None = None,
    subcategory: str | None = None,
    min_ports: int | None = None,
    poe: bool | None = None,
    min_poe_budget: float | None = None,
    min_sfp: int | None = None,
    min_sfp_plus: int | None = None,
    min_10g_ports: int | None = None,
    wifi_standard: str | None = None,
    mounting: str | None = None,
    indoor_outdoor: str | None = None,
    rackable: bool | None = None,
    fanless: bool | None = None,
    layer3: bool | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[Product]:
    params = ProductSearchParams.model_validate(
        {
            "q": q,
            "family": family,
            "category": category,
            "subcategory": subcategory,
            "min_ports": min_ports,
            "poe": poe,
            "min_poe_budget": min_poe_budget,
            "min_sfp": min_sfp,
            "min_sfp_plus": min_sfp_plus,
            "min_10g_ports": min_10g_ports,
            "wifi_standard": wifi_standard,
            "mounting": mounting,
            "indoor_outdoor": indoor_outdoor,
            "rackable": rackable,
            "fanless": fanless,
            "layer3": layer3,
        }
    )
    return search_products(db, params)


@router.post("/products", response_model=ProductRead)
def create_product(payload: ProductCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)) -> Product:
    product = Product(**payload.model_dump())
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


@router.patch("/products/{product_id}", response_model=ProductRead)
def update_product(product_id: int, payload: ProductUpdate, db: Session = Depends(get_db), _: User = Depends(require_admin)) -> Product:
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(product, key, value)
    db.commit()
    db.refresh(product)
    return product


@router.delete("/products/{product_id}", status_code=204)
def delete_product(product_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)) -> Response:
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Produit introuvable")
    db.delete(product)
    db.commit()
    return Response(status_code=204)


@router.get("/competitors/search", response_model=list[CompetitorMatchRead])
def search_competitors(
    reference: str,
    brand: str | None = None,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[CompetitorProduct]:
    matches = find_equivalences(db, brand, reference)
    ids = [item.id for item in matches]
    if not ids:
        return []
    return list(
        db.scalars(
            select(CompetitorProduct)
            .where(CompetitorProduct.id.in_(ids))
            .options(selectinload(CompetitorProduct.equivalences).selectinload(ProductEquivalence.omada_product))
        )
    )


@router.post("/competitors", response_model=CompetitorMatchRead)
def create_competitor(payload: CompetitorProductCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)) -> CompetitorProduct:
    competitor = CompetitorProduct(**payload.model_dump(exclude={"equivalences"}))
    db.add(competitor)
    db.flush()
    for equivalence in payload.equivalences:
        db.add(ProductEquivalence(competitor_id=competitor.id, **equivalence.model_dump()))
    db.commit()
    db.refresh(competitor)
    return competitor


@router.get("/topologies", response_model=list[TopologyRead])
def list_topologies(db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> list[Topology]:
    return list(db.scalars(select(Topology).order_by(Topology.updated_at.desc())))


@router.post("/topologies", response_model=TopologyRead)
def create_topology(payload: TopologyCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> Topology:
    topology = Topology(**payload.model_dump(mode="json"), created_by_id=user.id)
    db.add(topology)
    db.commit()
    db.refresh(topology)
    return topology


@router.get("/topologies/{topology_id}", response_model=TopologyRead)
def get_topology(topology_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> Topology:
    topology = db.get(Topology, topology_id)
    if not topology:
        raise HTTPException(status_code=404, detail="Topologie introuvable")
    return topology


@router.patch("/topologies/{topology_id}", response_model=TopologyRead)
def update_topology(topology_id: int, payload: TopologyUpdate, db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> Topology:
    topology = db.get(Topology, topology_id)
    if not topology:
        raise HTTPException(status_code=404, detail="Topologie introuvable")
    for key, value in payload.model_dump(exclude_unset=True, mode="json").items():
        setattr(topology, key, value)
    db.commit()
    db.refresh(topology)
    return topology


@router.post("/tools/poe", response_model=PoeResult)
def poe_from_graph(graph: TopologyGraph, db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> PoeResult:
    return calculate_poe(db, graph)


@router.post("/tools/bom", response_model=BomResult)
def bom_from_graph(graph: TopologyGraph, db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> BomResult:
    return generate_bom(db, graph)


@router.get("/topologies/{topology_id}/bom", response_model=BomResult)
def topology_bom(topology_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> BomResult:
    topology = db.get(Topology, topology_id)
    if not topology:
        raise HTTPException(status_code=404, detail="Topologie introuvable")
    graph = TopologyGraph.model_validate(topology.graph)
    return generate_bom(db, graph, topology_id=topology.id)


@router.get("/topologies/{topology_id}/exports/bom.csv", response_class=PlainTextResponse)
def export_bom_csv(topology_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> str:
    topology = db.get(Topology, topology_id)
    if not topology:
        raise HTTPException(status_code=404, detail="Topologie introuvable")
    bom = generate_bom(db, TopologyGraph.model_validate(topology.graph), topology_id=topology.id)
    return bom_to_csv(bom)


@router.get("/topologies/{topology_id}/exports/drawio", response_class=PlainTextResponse)
def export_drawio(topology_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)) -> str:
    topology = db.get(Topology, topology_id)
    if not topology:
        raise HTTPException(status_code=404, detail="Topologie introuvable")
    graph = TopologyGraph.model_validate(topology.graph)
    return graph_to_drawio(graph, topology_products(db, topology))
