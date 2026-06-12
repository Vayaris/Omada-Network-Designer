import re

from app.models.domain import ProductFamily

ROUTER_SOURCE = "https://www.omadanetworks.com/fr/business-networking/all-omada-router/"
SWITCH_SOURCE = "https://www.omadanetworks.com/fr/business-networking/all-omada-switch/"
WIFI_SOURCE = "https://www.omadanetworks.com/fr/business-networking/all-omada-wifi/"


def _num_before(pattern: str, text: str) -> int | None:
    match = re.search(pattern, text, flags=re.IGNORECASE)
    return int(match.group(1)) if match else None


def _common(reference: str, family: ProductFamily, category: str, subcategory: str, description: str, specs: dict) -> dict:
    specs = {"source_url": specs.pop("source_url", ""), **specs}
    return {
        "reference": reference,
        "name": reference,
        "family": family,
        "category": category,
        "subcategory": subcategory,
        "description": description,
        "status": "active",
        "indicative_price": None,
        "specs": specs,
    }


def _speed_mbps(value: object) -> int:
    text = str(value or "").lower().replace(",", ".")
    if "25g" in text:
        return 25000
    if "10g" in text:
        return 10000
    if "2.5g" in text:
        return 2500
    if "5g" in text:
        return 5000
    if "100m" in text or "10/100" in text:
        return 100
    return 1000


def _speed_label(speed_mbps: int) -> str:
    if speed_mbps >= 25000:
        return "25G"
    if speed_mbps >= 10000:
        return "10G"
    if speed_mbps >= 5000:
        return "5G"
    if speed_mbps >= 2500:
        return "2.5G"
    if speed_mbps >= 1000:
        return "1G"
    return f"{speed_mbps}M"


def _port(
    port_id: str,
    label: str,
    count: int,
    medium: str,
    connector: str,
    speed_mbps: int,
    roles: list[str],
    poe: str | None = None,
) -> dict:
    payload = {
        "id": port_id,
        "label": label,
        "count": count,
        "medium": medium,
        "connector": connector,
        "speed_mbps": speed_mbps,
        "roles": roles,
    }
    if poe:
        payload["poe"] = poe
    return payload


def _rj45(port_id: str, label: str, count: int, speed_mbps: int, roles: list[str], poe: str | None = None) -> dict:
    return _port(port_id, label, count, "copper", "rj45", speed_mbps, roles, poe)


def _sfp(port_id: str, label: str, count: int, speed_mbps: int, roles: list[str]) -> dict:
    connector = "sfp28" if speed_mbps >= 25000 else "sfp+" if speed_mbps >= 10000 else "sfp"
    return _port(port_id, label, count, "fiber", connector, speed_mbps, roles)


ROUTER_PORT_OVERRIDES: dict[str, list[dict]] = {
    "ER7412-M2": [
        _rj45("wan-lan-rj45-2-5g", "2x WAN/LAN RJ45 2.5G", 2, 2500, ["wan", "lan", "wan_lan"]),
        _rj45("wan-lan-rj45-1g", "8x WAN/LAN RJ45 1G", 8, 1000, ["wan", "lan", "wan_lan"]),
        _sfp("wan-lan-sfp-1g", "2x WAN/LAN SFP 1G", 2, 1000, ["wan", "lan", "wan_lan", "uplink"]),
    ],
    "ER7206": [
        _rj45("wan-rj45-1g", "1x WAN RJ45 1G", 1, 1000, ["wan"]),
        _rj45("wan-lan-rj45-1g", "4x WAN/LAN RJ45 1G", 4, 1000, ["wan", "lan", "wan_lan"]),
        _sfp("wan-lan-sfp-1g", "1x WAN/LAN SFP 1G", 1, 1000, ["wan", "lan", "wan_lan", "uplink"]),
    ],
    "ER8411": [
        _sfp("wan-sfp-plus-10g", "1x WAN SFP+ 10G", 1, 10000, ["wan"]),
        _sfp("wan-lan-sfp-plus-10g", "1x WAN/LAN SFP+ 10G", 1, 10000, ["wan", "lan", "wan_lan", "uplink"]),
        _rj45("lan-rj45-1g", "8x RJ45 1G", 8, 1000, ["lan", "wan_lan"]),
    ],
    "ER707-M2": [
        _rj45("wan-lan-rj45-2-5g", "2x RJ45 2.5G", 2, 2500, ["wan", "lan", "wan_lan"]),
        _rj45("wan-lan-rj45-1g", "4x RJ45 1G", 4, 1000, ["wan", "lan", "wan_lan"]),
        _sfp("wan-lan-sfp-1g", "1x SFP 1G", 1, 1000, ["wan", "lan", "wan_lan", "uplink"]),
    ],
    "ER605": [
        _rj45("wan-rj45-1g", "1x WAN RJ45 1G", 1, 1000, ["wan"]),
        _rj45("lan-rj45-1g", "4x LAN/WAN RJ45 1G", 4, 1000, ["lan", "wan_lan"]),
    ],
    "ER7406": [
        _rj45("wan-lan-rj45-1g", "5x RJ45 1G", 5, 1000, ["wan", "lan", "wan_lan"]),
        _sfp("wan-lan-sfp-1g", "1x SFP 1G", 1, 1000, ["wan", "lan", "wan_lan", "uplink"]),
    ],
    "ER605W": [
        _rj45("wan-rj45-1g", "1x WAN RJ45 1G", 1, 1000, ["wan"]),
        _rj45("lan-rj45-1g", "4x LAN/WAN RJ45 1G", 4, 1000, ["lan", "wan_lan"]),
    ],
    "ER706W": [
        _rj45("wan-lan-rj45-1g", "Ports RJ45 1G", 5, 1000, ["wan", "lan", "wan_lan"]),
    ],
    "ER706W-4G": [
        _rj45("wan-rj45-1g", "1x WAN RJ45 1G", 1, 1000, ["wan"]),
        _rj45("wan-lan-rj45-1g", "5x WAN/LAN RJ45 1G", 5, 1000, ["wan", "lan", "wan_lan"]),
    ],
    "ER7212PC": [
        _sfp("wan-lan-sfp-1g", "2x WAN/LAN SFP 1G", 2, 1000, ["wan", "lan", "wan_lan", "uplink"]),
        _rj45("wan-rj45-1g", "1x WAN RJ45 1G", 1, 1000, ["wan"]),
        _rj45("wan-lan-rj45-1g", "1x WAN/LAN RJ45 1G", 1, 1000, ["wan", "lan", "wan_lan"]),
        _rj45("lan-rj45-1g-poe", "8x LAN RJ45 1G PoE+", 8, 1000, ["lan", "downlink", "access", "poe_out"], "poe+"),
    ],
}


def _infer_router_ports(reference: str, specs: dict) -> list[dict]:
    if reference in ROUTER_PORT_OVERRIDES:
        return ROUTER_PORT_OVERRIDES[reference]
    speed = _speed_mbps(specs.get("wan_speed"))
    total = int(specs.get("wan_ports") or 0) + int(specs.get("lan_ports") or 0)
    ports: list[dict] = []
    if total:
        ports.append(_rj45(f"wan-lan-rj45-{_speed_label(speed).lower()}", f"{total}x WAN/LAN RJ45 {_speed_label(speed)}", total, speed, ["wan", "lan", "wan_lan"]))
    elif specs.get("cellular"):
        ports.append(_rj45("lan-rj45-1g", "Ports RJ45 1G", 2, 1000, ["wan", "lan", "wan_lan"]))
    if specs.get("sfp_ports"):
        ports.append(_sfp("wan-lan-sfp-1g", f"{specs['sfp_ports']}x SFP 1G", int(specs["sfp_ports"]), 1000, ["wan", "lan", "wan_lan", "uplink"]))
    if specs.get("sfp_plus_ports"):
        ports.append(_sfp("wan-lan-sfp-plus-10g", f"{specs['sfp_plus_ports']}x SFP+ 10G", int(specs["sfp_plus_ports"]), 10000, ["wan", "lan", "wan_lan", "uplink"]))
    return ports


def _infer_switch_ports(series: str, description: str, specs: dict) -> list[dict]:
    text = description.lower().replace(",", ".")
    total_ports = int(specs.get("ports") or 0)
    poe_ports = int(specs.get("poe_ports") or 0)
    sfp_plus = int(specs.get("sfp_plus_ports") or 0)
    sfp = int(specs.get("sfp_ports") or 0)
    ports_25g = int(specs.get("ports_25g") or 0)
    downlink_speed = _speed_mbps(specs.get("downlink_speed"))
    poe = "poe++" if specs.get("poe_plus_plus") else "poe+" if specs.get("poe_plus") else "poe" if specs.get("poe") else None
    profiles: list[dict] = []
    sfp_downlinks = bool(re.search(r"(ports?\s+sfp|sfp\s+\d+\s*ports?)", text))
    all_sfp_plus_downlinks = "ports 10ge sfp+" in text or "ports 10g sfp+" in text or ("ports 10g" in text and "base-t" not in text and "rj45" not in text and "poe" not in text)

    if sfp_downlinks and total_ports:
        profiles.append(_sfp(f"downlink-sfp-{_speed_label(downlink_speed).lower()}", f"{total_ports}x SFP {_speed_label(downlink_speed)}", total_ports, downlink_speed, ["lan", "downlink"]))
    elif all_sfp_plus_downlinks and total_ports:
        profiles.append(_sfp("downlink-sfp-plus-10g", f"{total_ports}x SFP+ 10G", total_ports, 10000, ["lan", "downlink", "uplink"]))
    else:
        downlink_count = poe_ports if poe_ports and sfp_plus and total_ports > poe_ports else total_ports
        if downlink_count:
            profiles.append(_rj45(f"downlink-rj45-{_speed_label(downlink_speed).lower()}", f"{downlink_count}x RJ45 {_speed_label(downlink_speed)}", downlink_count, downlink_speed, ["lan", "downlink", "access"] + (["poe_out"] if poe else []), poe))

    if sfp:
        profiles.append(_sfp("uplink-sfp-1g", f"{sfp}x SFP 1G", sfp, 1000, ["lan", "uplink"]))
    if sfp_plus and not all_sfp_plus_downlinks:
        profiles.append(_sfp("uplink-sfp-plus-10g", f"{sfp_plus}x SFP+ 10G", sfp_plus, 10000, ["lan", "uplink"]))
    if ports_25g:
        profiles.append(_sfp("uplink-sfp28-25g", f"{ports_25g}x SFP28 25G", ports_25g, 25000, ["lan", "uplink"]))

    if not profiles and series == "Non administrable":
        profiles.append(_rj45("downlink-rj45-1g", "RJ45 1G", total_ports or 1, 1000, ["lan", "downlink", "access"]))
    return profiles


def _infer_ap_ports(specs: dict) -> list[dict]:
    speed = _speed_mbps(specs.get("network_port"))
    poe = "poe++" if specs.get("poe_plus_plus") else "poe+" if specs.get("poe_plus") else "poe" if specs.get("poe") else None
    return [_rj45(f"eth-rj45-{_speed_label(speed).lower()}", f"1x Ethernet RJ45 {_speed_label(speed)}", 1, speed, ["lan", "uplink", "poe_in"], poe)]


def router(reference: str, subcategory: str, description: str, **extra: object) -> dict:
    text = f"{reference} {description}".lower()
    specs = {
        "source_url": ROUTER_SOURCE,
        "designer_role": "router",
        "network_layer": "router",
        "multi_wan": True,
        "rackable": "rackable" in text or "rack" in text,
        "wifi": "wifi" in text or reference.endswith("W") or "-4G" in reference or "5G" in reference,
        "cellular": "4g" in text or "5g" in text or "-4G" in reference or "-5G" in reference,
        "wan_speed": "10G" if "10g" in text else "2.5G" if "multi-gigabit" in text or "2,5" in text else "1G",
    }
    specs.update(extra)
    specs["port_profiles"] = _infer_router_ports(reference, specs)
    return _common(reference, ProductFamily.router, "Routeurs", subcategory, description, specs)


def switch(reference: str, series: str, description: str, **extra: object) -> dict:
    text = f"{reference} {description}".lower()
    ports = _num_before(r"(\d+)\s*(?:x|×)?\s*ports?", text)
    poe_ports = _num_before(r"(\d+)\s*(?:x|×)?\s*ports?\s*poe", text)
    sfp_plus = _num_before(r"(\d+)\s*(?:x|×)?\s*(?:emplacements|slots?|ports?)\s*(?:10g|10ge|sfp\+)", text)
    sfp = _num_before(r"(\d+)\s*(?:x|×)?\s*(?:emplacements|slots?|ports?)\s*(?:sfp)(?!\+)", text)
    ports_25g = _num_before(r"(\d+)\s*(?:x|×)?\s*(?:emplacements|slots?|ports?)\s*25g", text)
    layer = "core" if series in {"Campus", "Aggregation"} else "distribution" if series in {"Access Max", "Access Pro", "Access Plus"} else "access"
    specs = {
        "source_url": SWITCH_SOURCE,
        "designer_role": layer,
        "network_layer": layer,
        "ports": ports,
        "poe": "poe" in text,
        "poe_ports": poe_ports,
        "poe_plus": "poe+" in text,
        "poe_plus_plus": "poe++" in text,
        "sfp_ports": sfp,
        "sfp_plus_ports": sfp_plus,
        "ports_10g": sfp_plus if "10g" in text or "10ge" in text else None,
        "ports_25g": ports_25g,
        "downlink_speed": "10G" if "10gbase" in text or "32 ports 10ge" in text else "2.5G" if "2.5g" in text or "2,5g" in text else "1G",
        "uplink_speed": "25G" if "25g" in text else "10G" if "10g" in text or "10ge" in text or "sfp+" in text else "1G",
        "stackable": "stackable" in text or "empilage" in text,
        "rackable": "rackable" in text or series in {"Campus", "Aggregation", "Access Max", "Access Pro", "Access Plus"},
        "layer2": "l2" in text or "smart" in text or "easy" in text,
        "layer3": "l3" in text,
        "managed": "non administrable" not in text,
    }
    specs.update({key: value for key, value in extra.items() if value is not None})
    specs["port_profiles"] = _infer_switch_ports(series, description, specs)
    return _common(reference, ProductFamily.switch, "Switches", series, description, specs)


def ap(reference: str, subcategory: str, description: str, **extra: object) -> dict:
    text = f"{reference} {description}".lower()
    wifi_standard = "WiFi 7" if "wifi 7" in text or "be" in text else "WiFi 6" if "wifi 6" in text or "ax" in text else "WiFi 5" if "ac" in text else "WiFi 4" if "300 mbps" in text or "wifi n" in text else None
    rate_match = re.search(r"\b(AX|BE|AC)\s?(\d{3,5})\b", description, flags=re.IGNORECASE)
    rate = f"{rate_match.group(1).upper()}{rate_match.group(2)}" if rate_match else None
    environment = "outdoor" if "outdoor" in text or "extérieur" in text else "indoor"
    mounting = "wall" if "wall" in text or "mural" in text else "desktop" if "bureau" in text or "desktop" in text else "bridge" if "pont" in text or "bridge" in text else "ceiling"
    specs = {
        "source_url": WIFI_SOURCE,
        "designer_role": "ap",
        "network_layer": "ap",
        "wifi_standard": wifi_standard,
        "wifi_rate": rate,
        "poe": "poe" in text,
        "poe_plus": "poe+" in text or "wifi 7" in text,
        "network_port": "10G" if "10g" in text else "2.5G" if "multi-gigabit" in text or "2.5g" in text or "2,5g" in text or "be9300" in text else "1G",
        "mounting": mounting,
        "environment": environment,
        "gpon": "gpon" in text,
    }
    specs.update(extra)
    specs["port_profiles"] = _infer_ap_ports(specs)
    return _common(reference, ProductFamily.access_point, "Points d'accès", subcategory, description, specs)


def gpon(reference: str, subcategory: str, description: str, **extra: object) -> dict:
    text = f"{reference} {description}".lower()
    specs = {
        "source_url": WIFI_SOURCE,
        "designer_role": "gpon",
        "network_layer": "gpon",
        "gpon": True,
        "olt": "terminal de ligne" in text or "olt" in text,
        "onu": "onu" in text,
        "sfp": "sfp" in text or "module" in text,
    }
    specs.update(extra)
    return _common(reference, ProductFamily.gpon, "GPON", subcategory, description, specs)


def accessory(reference: str, subcategory: str, description: str) -> dict:
    return _common(reference, ProductFamily.accessory, "Accessoires", subcategory, description, {"source_url": WIFI_SOURCE, "designer_role": "client"})


ROUTERS = [
    router("ER7412-M2", "Routeurs VPN filaires", "Routeur VPN Omada Multi-Gigabit", wan_ports=2, lan_ports=10, sfp_ports=2),
    router("ER7206", "Routeurs VPN filaires", "Routeur VPN Omada Gigabit avec 1 port SFP", wan_ports=2, lan_ports=4, sfp_ports=1),
    router("ER8411", "Routeurs VPN filaires", "Routeur VPN Omada avec ports 10G", wan_ports=2, lan_ports=8, sfp_plus_ports=2, ports_10g=2, vpn_throughput_mbps=4800, rackable=True),
    router("ER707-M2", "Routeurs VPN filaires", "Routeur VPN Omada Multi-Gigabit", wan_ports=2, lan_ports=4, sfp_ports=1),
    router("ER605", "Routeurs VPN filaires", "Routeur VPN Omada Gigabit", wan_ports=1, lan_ports=4),
    router("ER7406", "Routeurs VPN WiFi", "Routeur VPN de bureau/rackable Gigabit Omada", wan_ports=2, lan_ports=4, rackable=True),
    router("ER605W", "Routeurs VPN WiFi", "Routeur VPN Omada AC1350 Gigabit", wan_ports=1, lan_ports=4, wifi_standard="WiFi 5"),
    router("ER706W", "Routeurs VPN WiFi", "Routeur VPN Omada AX3000 Gigabit", wan_ports=2, lan_ports=4, wifi_standard="WiFi 6"),
    router("ER706WP-4G", "Routeurs 5G / 4G WiFi", "Routeur VPN Omada 4G+ Cat6 WiFi AX3000 Gigabit avec 4 ports PoE+", wifi_standard="WiFi 6", poe=True, poe_ports=4),
    router("ER703WP-4G-Outdoor", "Routeurs 5G / 4G WiFi", "Routeur 4G+ Cat6 WiFi 6 AX3000 extérieur/intérieur Omada", wifi_standard="WiFi 6", environment="outdoor"),
    router("ER706W-4G", "Routeurs 5G / 4G WiFi", "Routeur VPN Omada 4G+ Cat6 WiFi AX3000 Gigabit", wifi_standard="WiFi 6"),
    router("NX510v", "Routeurs 5G / 4G WiFi", "Routeur Téléphonie 5G WiFi 6 AX3000", wifi_standard="WiFi 6"),
    router("ER701-5G-Outdoor", "Routeurs 5G / 4G WiFi", "Routeur extérieur Omada 5G", environment="outdoor"),
    router("ER7212PC", "Routeurs intégrés", "Contrôleur / Routeur VPN Gigabit 3 en 1", wan_ports=2, lan_ports=8, sfp_ports=2, poe=True, poe_budget_w=110, controller_integrated=True),
]


SWITCHES = [
    switch("SG5428XF", "Campus", "Switch managé L3 Lite Stackable SFP 24 ports Omada Campus avec 4 emplacements 10G"),
    switch("SG5428XMPP", "Campus", "Switch Gigabit Omada 24 ports PoE++ rackable administrable L3 avec 4 emplacements 10G"),
    switch("SG5428X", "Campus", "Switch Omada Gigabit 24 ports L3 rackable avec 4 emplacements 10G"),
    switch("SX6632YF", "Campus", "Switch administrable L3 stackable Omada 26 ports 10G avec 6 emplacements 25G"),
    switch("SG6428X", "Campus", "Switch administrable L3 Omada 24 ports Gigabit stackable avec 4x slots 10G"),
    switch("SG6428XHP", "Campus", "Switch administrable L3 Omada 24 ports Gigabit Stackable avec 4x slots 10G"),
    switch("SG6654X", "Campus", "Switch administrable L3 Omada 48 ports Gigabit Stackable avec 6x slots 10G"),
    switch("SG6654XHP", "Campus", "Switch administrable L3 Omada 48 ports Gigabit Stackable PoE+ avec 6x slots 10G"),
    switch("S5500-24F4XF", "Campus", "Switch administrable L2+ Omada Pro 24 ports SFP avec 4 slots SFP+"),
    switch("TL-SG3428XF", "Aggregation", "Switch administrable JetStream 24 ports SFP L2+ avec 4 emplacements SFP+ 10GE"),
    switch("TL-SX3016F", "Aggregation", "Switch administrable JetStream 16 ports 10GE SFP+ L2+"),
    switch("TL-SX3008F", "Aggregation", "Switch administrable JetStream 8 ports 10GE SFP+ L2+"),
    switch("SX3832", "Access Max", "Switch administrable L2+ Omada 24 ports 10GBASE-T avec 8 slots SFP+ 10GE"),
    switch("SX3832MPP", "Access Max", "Switch administrable L2+ Omada 32 ports 10GE L2+ avec 24 ports PoE++"),
    switch("TL-SX3206HPP", "Access Max", "Switch administrable JetStream 6 ports 10GE L2+ dont 4 ports PoE++"),
    switch("SG3428X-M2", "Access Pro", "Switch administrable Omada 24 ports 2.5GBASE-T L2+ avec 4 emplacements SFP+ 10GE"),
    switch("SG2210XMP-M2", "Access Pro", "Smart Switch Omada 8 ports 2.5GBASE-T et 2 ports 10GE SFP+ avec 8 ports PoE+"),
    switch("TL-SG3428X-M2", "Access Pro", "Switch administrable 24 ports 2.5GBASE-T L2+ avec 4x slots SFP+ 10GE"),
    switch("TL-SG3210XHP-M2", "Access Pro", "Switch administrable Niveau L2+ JetStream 8 ports PoE+ 2.5G et 2 ports SFP+ 10G"),
    switch("SG3218XP-M2", "Access Pro", "Switch administrable Omada 16 ports 2,5G et 2 ports 10GE SFP+ L2+ avec 8 ports PoE+"),
    switch("SG3452XMPP", "Access Plus", "Switch administrable Omada Gigabit 48 ports et 10GE SFP+ L2+ 4 ports avec PoE+ 40 ports et PoE++ 8 ports"),
    switch("TL-SG3428XMP", "Access Plus", "Switch administrable JetStream 24 ports PoE+ Gigabit et 4 ports 10GE SFP+ L2+"),
    switch("TL-SG3428X", "Access Plus", "Switch administrable JetStream L2+ 24 ports Gigabit avec 4 emplacements SFP+ 10GE"),
    switch("SG2206MP", "Access", "Switch Gigabit Omada Access à 6 ports avec PoE+ pour 4 ports"),
    switch("SG2452LP", "Access", "Omada 52 Ports Gigabit Smart Switch with 32-Port PoE+"),
    switch("TL-SG2008", "Access", "Smart Switch JetStream 8 ports Gigabit"),
    switch("TL-SG2210P", "Access", "Smart Switch 10 ports Gigabit avec 8 ports PoE+"),
    switch("TL-SG2218", "Access", "Smart Switch JetStream 16 ports Gigabit Smart avec 2 slots SFP"),
    switch("TL-SG3452P", "Access", "Switch administrable L2+ 52 ports Gigabit avec 48 ports PoE+"),
    switch("TL-SG3428MP", "Access", "Switch JetStream administrable 28 ports Gigabit L2 avec 24 ports PoE+"),
    switch("TL-SG2008P", "Access", "Smart Switch JetStream 8 ports Gigabit avec 4 ports PoE+"),
    switch("TL-SG2210MP", "Access", "Smart Switch JetStream 10 ports Gigabit avec 8 ports PoE+"),
    switch("TL-SG2428P", "Access", "Smart Switch JetStream 28 ports Gigabit avec 24 ports PoE+"),
    switch("TL-SG2216", "Access", "Smart Switch administrable 16 ports Gigabit avec 2 emplacements combinés SFP"),
    switch("TL-SG2452", "Access", "Smart Switch administrable 48 ports Gigabit plus 4 emplacements SFP"),
    switch("ES228GP", "Agile", "Switch Gigabit facile à gérer Omada à 28 ports avec PoE+ pour 24 ports"),
    switch("ES220GP", "Agile", "Switch Gigabit facile à gérer Omada à 20 ports avec PoE+ pour 16 ports"),
    switch("ES208GP", "Agile", "Switch Gigabit Omada facile à gérer, 8 ports avec PoE+"),
    switch("ES206GP", "Agile", "Easy Switch administrable Omada 6 ports Gigabit avec 4 ports PoE+"),
    switch("ES228GMP", "Agile", "Switch 28 ports Gigabit Omada facile à gérer avec 24 ports PoE+"),
    switch("ES210GMP", "Agile", "Switch 10 ports Gigabit Omada facile à gérer avec 8 ports PoE+"),
    switch("ES220GMP", "Agile", "Switch Omada Gigabit 20 ports facile à gérer avec 16 ports PoE+"),
    switch("ES205GP", "Agile", "Easy Switch administrable Omada 5 ports Gigabit avec 4 ports PoE+"),
    switch("ES210GP", "Agile", "Easy switch administrable Omada 10 ports Gigabit avec 8 ports PoE+"),
    switch("ES205G", "Agile", "Easy Smart administrable Gigabit Omada à 5 ports"),
    switch("IES206G", "Industriel", "Switch industriel facile à gérer Omada 6 ports Gigabit"),
    switch("IES208G", "Industriel", "Switch industriel facile à gérer Omada 8 ports Gigabit"),
    switch("IES206GPP", "Industriel", "Switch industriel facile à gérer Omada 6 ports Gigabit avec 3 ports PoE+ et 1 port PoE++"),
    switch("IES210GPP", "Industriel", "Switch industriel Gigabit Omada 10 ports facile à gérer avec 6 ports PoE+ et 2 ports PoE++"),
    switch("LS1210P", "Non administrable", "Switch de bureau 8 ports 10/100Mbps + 2 ports Gigabit avec 8 ports PoE+"),
    switch("LS106P", "Non administrable", "Switch de bureau non administrable 6 ports 10/100 Mbps avec 4 ports PoE+"),
    switch("TL-SG608E", "Non administrable", "Easy Smart Switch 8 ports Gigabit"),
    switch("TL-SG1016D", "Non administrable", "Switch rackable/de bureau 16 ports Gigabit"),
    switch("DS1008X", "Non administrable", "Switch de bureau/rackable Omada 8 ports 10G non administrable"),
    switch("DS105X", "Non administrable", "Switch de bureau Omada 5 ports 10G"),
    switch("DS108G-M2", "Non administrable", "Switch de bureau Omada 8 ports 2.5G Multi-Gigabit non administrable"),
    switch("DS105G-M2", "Non administrable", "Switch de bureau Omada 5 ports 2.5G Multi-Gigabit non administrable"),
    switch("DS1024G", "Non administrable", "Switch rackable Omada 24 ports Gigabit non administrable"),
    switch("DS1018GMP", "Non administrable", "Switch Omada 18 ports Gigabit non administrable avec 16 ports PoE+"),
    switch("DS1016G", "Non administrable", "Switch rackable Omada 16 ports Gigabit non administrable"),
    switch("DS111P", "Non administrable", "Switch de bureau non administrable Omada 8 ports 10/100 Mbps + 3-Port Gigabit avec 8 ports PoE+"),
    switch("DS110GMP", "Non administrable", "Switch de bureau Omada 10 ports Gigabit non administrable avec 8 ports PoE+"),
    switch("DS108GP", "Non administrable", "Switch de bureau Omada 8 ports Gigabit non administrable avec 8 ports PoE+"),
    switch("DS108G", "Non administrable", "Switch de bureau non administrable Omada 8 ports Gigabit"),
    switch("DS106GPP", "Non administrable", "Switch de bureau Omada non administrable 6 ports Gigabit avec 3 ports PoE+ et 1 port PoE++"),
    switch("DS106P", "Non administrable", "Switch de bureau non administrable Omada à 6 ports 10/100 Mbps avec 4 ports PoE+"),
    switch("DS105GP", "Non administrable", "Switch de bureau non administrable Omada 5 ports Gigabit avec 4 ports PoE+"),
    switch("DS105G", "Non administrable", "Switch de bureau Omada 5 ports Gigabit non administrable"),
]


ACCESS_POINTS = [
    ap("EAP660 HD", "Plafonnier", "Point d'accès WiFi 6 - AX3600 bi-bande Multi-Gigabit plafonnier", network_port="2.5G"),
    ap("EAP787", "Plafonnier", "Point d'accès WiFi 7 tri-bande BE12000 plafonnier"),
    ap("EAP650 D30-Outdoor", "Plafonnier", "Point d'accès WiFi 6 AX3000 intérieur/extérieur", environment="outdoor"),
    ap("EAP775", "Plafonnier", "Point d'accès WiFi 7 BE9300 Tri-Bande plafonnier"),
    ap("EAP673-Extender", "Plafonnier", "Point d'accès WiFi 6 Mesh AX5400 avec prise gigogne intégrée"),
    ap("EAP723", "Plafonnier", "Point d'accès WiFi 7 BE3600 plafonnier"),
    ap("EAP653 UR", "Plafonnier", "Point d'accès WiFi 6 AX3000 plafonnier"),
    ap("EAP683 UR", "Plafonnier", "Point d'accès WiFi 6 AX6000 plafonnier"),
    ap("EAP673", "Plafonnier", "Point d'accès WiFi 6 AX5400 plafonnier"),
    ap("EAP773", "Plafonnier", "Point d'accès WiFi 7 BE9300 Tri-Bande plafonnier", network_port="10G", poe_plus=True),
    ap("EAP683 LR", "Plafonnier", "Point d'accès WiFi 6 AX6000 plafonnier"),
    ap("EAP680", "Plafonnier", "Point d'accès WiFi 6 AX6000 plafonnier"),
    ap("EAP783", "Plafonnier", "Point d'accès WiFi 7 BE19000 Tri-Bande plafonnier", network_port="10G"),
    ap("EAP670", "Plafonnier", "Point d'accès WiFi 6 AX5400 bi-bande plafonnier"),
    ap("EAP650", "Plafonnier", "Point d'accès WiFi 6 AX3000 plafonnier"),
    ap("EAP610", "Plafonnier", "Point d'accès plafonnier WiFi 6 AX1800 bi-bande"),
    ap("EAP620 HD", "Plafonnier", "Point d'accès WiFi 6 AX1800 plafonnier"),
    ap("EAP245", "Plafonnier", "Point d'accès WiFi bi-bande AC1750 PoE Gigabit - Plafonnier"),
    ap("EAP772", "Plafonnier", "Point d'accès WiFi 7 tri-bande BE9300 plafonnier", network_port="2.5G"),
    ap("EAP225", "Plafonnier", "AC1350 Wireless MU-MIMO Gigabit Ceiling Mount Access Point"),
    ap("EAP223", "Plafonnier", "Point d'accès WiFi AC1350 MU-MIMO Gigabit plafonnier"),
    ap("EAP613", "Plafonnier", "Point d'accès WiFi 6 AX1800 plafonnier"),
    ap("Omada EAP770", "Plafonnier", "Point d'accès WiFi 7 BE11000 tri-bande plafonnier"),
    ap("EAP653", "Plafonnier", "Point d'accès WiFi 6 AX3000 plafonnier"),
    ap("EAP265 HD", "Plafonnier", "Point d'accès WiFi AC1750 MU-MIMO Gigabit plafonnier"),
    ap("EAP115", "Plafonnier", "Point d'accès WiFi N 300 Mbps PoE - Plafonnier"),
    ap("EAP775-Wall", "Mural", "BE9300 Point d'accès WiFi 7 mural"),
    ap("EAP625GP-Wall", "Mural", "Point d'accès WiFi 6 AX1800 GPON Omada mural", gpon=True),
    ap("EAP725-Wall", "Mural", "BE3600 Wall Plate Wi-Fi 7 Access Point"),
    ap("EAP615-WE", "Mural", "Point d'accès WiFi 6 AX1800 mural"),
    ap("EAP615-Wall", "Mural", "Point d'accès WiFi 6 AX1800 mural"),
    ap("EAP230-Wall", "Mural", "Point d'accès WiFi AC1200 Gigabit mural Omada MU-MIMO"),
    ap("EAP655-Wall", "Mural", "Point d'accès WiFi 6 AX3000 mural"),
    ap("EAP650-Wall", "Mural", "Point d'accès WiFi 6 AX3000 mural"),
    ap("EAP235-Wall", "Mural", "Point d'accès WiFi AC1200 mural Omada MU-MIMO Gigabit"),
    ap("EAP225-Wall", "Mural", "Point d'accès mural WiFi AC 1200 Mbps MU-MIMO PoE"),
    ap("EAP115-Wall", "Mural", "Point d'accès WiFi N 300 Mbps PoE mural"),
    ap("EAP650GP-Desktop", "Bureau", "Point d'accès de bureau WiFi 6 AX3000 GPON Omada", gpon=True),
    ap("EAP650-Desktop", "Bureau", "Point d'accès de bureau Omada WiFi 6 AX3000"),
    ap("EAP725-Outdoor", "Outdoor", "Point d'accès WiFi 7 intérieur/extérieur Omada BE5000 avec antennes directionnelles/omnidirectionnelles", environment="outdoor"),
    ap("EAP650 D120-Outdoor", "Outdoor", "Point d'accès WiFi 6 AX3000 Indoor/Outdoor", environment="outdoor"),
    ap("EAP772-Outdoor", "Outdoor", "Point d'accès WiFi 7 BE9300 Indoor/Outdoor", environment="outdoor"),
    ap("EAP623-Outdoor HD", "Outdoor", "Point d'accès WiFi 6 AX1800 Indoor/Outdoor", environment="outdoor"),
    ap("EAP625-Outdoor HD", "Outdoor", "Point d'accès WiFi 6 AX1800 Indoor/Outdoor", environment="outdoor"),
    ap("EAP650-Outdoor", "Outdoor", "Point d'accès WiFi 6 AX3000 Indoor/Outdoor", environment="outdoor"),
    ap("EAP610-Outdoor", "Outdoor", "Point d'accès WiFi6 AX1800 Indoor/Outdoor IP67", environment="outdoor"),
    ap("EAP668-Outdoor HD", "Outdoor", "Point d'accès WiFi 6 intérieur/extérieur AX3600", environment="outdoor"),
    ap("EAP225-Outdoor", "Outdoor", "Point d'accès WiFi Mesh AC1200 MU-MIMO Gigabit Extérieur (IP65)", environment="outdoor"),
    ap("EAP110-Outdoor", "Outdoor", "Point d'accès WiFi N 300 Mbps Extérieur (IP65)", environment="outdoor"),
    ap("Beam Bridge 5 UR KIT", "Pont WiFi", "Pont sans fil Omada 5 GHz 867 Mbps ultra-longue portée pour intérieur/extérieur", mounting="bridge"),
    ap("EAP115-Bridge KIT", "Pont WiFi", "Pont WiFi 5 GHz Omada longue portée 300 Mbps", mounting="bridge"),
    ap("EAP211-Bridge KIT", "Pont WiFi", "Pont WiFi 5 GHz 867 Mbps", mounting="bridge"),
    ap("EAP215-Bridge KIT", "Pont WiFi", "Pont WiFi 5 GHz 867 Mbps longue portée", mounting="bridge"),
]


GPON = [
    gpon("DS-P7001-16", "OLT", "Terminal de ligne optique GPON 16 ports Pizza-Box DeltaStream", ports=16),
    gpon("DS-PMA-C+", "SFP GPON", "Module GPON SFP Classe C+"),
    gpon("DS-P7001-08", "OLT", "Terminal de ligne optique GPON Pizza-box à 8 ports DeltaStream", ports=8),
    gpon("DS-P7001-04", "OLT", "Terminal de ligne optique GPON Pizza-box 4 ports DeltaStream", ports=4),
    gpon("XM60A", "ONU SFP", "Module GPON ONU SFP"),
]


CONTROLLERS_AND_ACCESSORIES = [
    _common("OC200", ProductFamily.controller, "Contrôleurs", "Hardware", "Contrôleur matériel Omada compact.", {"designer_role": "controller", "managed_devices": 100, "poe": True}),
    _common("OC300", ProductFamily.controller, "Contrôleurs", "Hardware", "Contrôleur matériel Omada rackable.", {"designer_role": "controller", "managed_devices": 500, "rackable": True}),
    _common("Omada Software Controller", ProductFamily.controller, "Contrôleurs", "Software", "Contrôleur logiciel Omada local.", {"designer_role": "controller", "software": True}),
    _common("Omada Cloud Essentials", ProductFamily.controller, "Contrôleurs", "Cloud", "Plateforme de gestion Omada Cloud Essentials.", {"designer_role": "controller", "cloud": True}),
    _common("TL-SM5310-T", ProductFamily.accessory, "Modules", "SFP+ cuivre", "Module SFP+ RJ45 10G.", {"designer_role": "client", "type": "sfp_plus_rj45", "speed": "10G"}),
    accessory("APM-103", "Accessoires PA", "Accessoire de fixation pour point d'accès Omada"),
    accessory("TL-APM200", "Accessoires PA", "Kit de montage sur poteau/mur pour point d'accès extérieur"),
]


def dedupe(products: list[dict]) -> list[dict]:
    by_reference: dict[str, dict] = {}
    for product in products:
        by_reference[product["reference"]] = product
    return list(by_reference.values())


PRODUCTS = dedupe(ROUTERS + SWITCHES + ACCESS_POINTS + GPON + CONTROLLERS_AND_ACCESSORIES)
