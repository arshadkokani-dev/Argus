import ipaddress
import socket
from urllib.parse import urlparse

class SSRFBlockedError(ValueError):
    """Raised when a target hostname or resolved IP violates SSRF network boundaries."""

BLOCKED_NETWORKS = [
    ipaddress.ip_network("127.0.0.0/8"),     # IPv4 Loopback
    ipaddress.ip_network("10.0.0.0/8"),      # RFC1918 Class A
    ipaddress.ip_network("172.16.0.0/12"),   # RFC1918 Class B
    ipaddress.ip_network("192.168.0.0/16"),  # RFC1918 Class C
    ipaddress.ip_network("169.254.0.0/16"),  # Link-Local & Cloud Metadata (IMDS)
    ipaddress.ip_network("::1/128"),         # IPv6 Loopback
    ipaddress.ip_network("fc00::/7"),        # IPv6 Unique Local
    ipaddress.ip_network("fe80::/10"),       # IPv6 Link-Local
]

def is_public_ip(ip_str: str) -> bool:
    try:
        ip_obj = ipaddress.ip_address(ip_str)
        if isinstance(ip_obj, ipaddress.IPv6Address) and ip_obj.ipv4_mapped:
            ip_obj = ip_obj.ipv4_mapped
    except ValueError:
        return False

    # Block unspecified addresses (0.0.0.0 / ::) and all private/loopback/metadata CIDRs
    if ip_obj.is_unspecified:
        return False

    return not any(ip_obj in net for net in BLOCKED_NETWORKS)

is_safe_ip = is_public_ip

def resolve_and_validate_host(url_or_host: str) -> list[str]:
    hostname = url_or_host
    if "://" in url_or_host:
        parsed = urlparse(url_or_host)
        if parsed.scheme not in ("http", "https") or not parsed.hostname:
            raise SSRFBlockedError("Invalid URL scheme or hostname.")
        hostname = parsed.hostname

    hostname = hostname.strip().lower()
    if hostname == "localhost":
        raise SSRFBlockedError(f"Blocked unsafe target hostname: {hostname}")

    try:
        infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        raise SSRFBlockedError(f"Could not resolve hostname: {hostname}")

    resolved_ips: list[str] = []
    for info in infos:
        ip_str = info[4][0]
        if not is_public_ip(ip_str):
            raise SSRFBlockedError(f"Blocked unsafe target IP ({ip_str}) for hostname: {hostname}")
        if ip_str not in resolved_ips:
            resolved_ips.append(ip_str)

    if not resolved_ips:
        raise SSRFBlockedError(f"No IP addresses resolved for hostname: {hostname}")

    return resolved_ips

def validate_target_url(url: str) -> str:
    resolve_and_validate_host(url)
    return url