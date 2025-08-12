import random
import time
from typing import Dict

def generate_metrics() -> Dict[str, float]:
    """Generate random server metrics"""
    return {
        "timestamp": time.time(),
        "cpu_usage": random.uniform(0, 100),
        "memory_usage": random.uniform(0, 100),
        "disk_usage": random.uniform(0, 100),
        "network_in": random.uniform(0, 1000),
        "network_out": random.uniform(0, 1000),
        "active_connections": random.randint(0, 500)
    }