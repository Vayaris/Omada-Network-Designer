from app.schemas.domain import TopologyGraph, TopologyNode


def test_topology_graph_schema_accepts_minimal_nodes():
    graph = TopologyGraph(nodes=[TopologyNode(id="router", role="router", label="ER8411", metadata={})], links=[])
    assert graph.nodes[0].role == "router"
