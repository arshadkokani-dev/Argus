import ipaddress
import socket
from urllib.parse import urlparse

BLOCKED_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),     # Loopback
    ipaddress.ip_network("10.0.0.0/8"),      # Private LAN
    ipaddress.ip_network("172.16.0.0/12"),   # Private Docker/LAN
    ipaddress.ip_network("192.168.0.0/16"),  # Home/Office Router LAN
    ipaddress.ip_network("169.254.0.0/16"),  # AWS/Cloud Metadata (169.254.169.254)
    ipaddress.ip_network("::1/128"),         # IPv6 Loopback
    ipaddress.ip_network("fc00::/7"),        # IPv6 Unique Local
    ipaddress.ip_network("fe80::/10"),       # IPv6 Link-Local
]


def is_safe_ip(ip_str: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
        if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
            ip_obj = ip_obj.ipv4_mapped
    except ValueError:
        return False

    return not any(ip_obj in net for net in BLOCKED_NETWORKS)


def validate_target_url(url: str) -> str:
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("Invalid URL scheme or hostname.")

    hostname = parsed.hostname.lower()
    if hostname in ("localhost", "0.0.0.0"):
        raise ValueError(f"Blocked unsafe target hostname: {hostname}")

    try:
        infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        raise ValueError(f"Could not resolve hostname: {hostname}")

    for info in infos:
        ip_str = info[4][0]
        if not is_safe_ip(ip_str):
            raise ValueError(f"Blocked unsafe target IP ({ip_str}) for hostname: {hostname}")

    return url