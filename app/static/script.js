// Initialize charts with empty data
const initChart = (ctx, label, color) => {
    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: label,
                data: [],
                borderColor: color,
                backgroundColor: color + '20',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100
                }
            },
            animation: {
                duration: 0
            },
            elements: {
                point: {
                    radius: 0
                }
            }
        }
    });
};

// Initialize all charts
const cpuCtx = document.getElementById('cpuChart').getContext('2d');
const memoryCtx = document.getElementById('memoryChart').getContext('2d');
const networkCtx = document.getElementById('networkChart').getContext('2d');
const diskCtx = document.getElementById('diskChart').getContext('2d');

const cpuChart = initChart(cpuCtx, 'CPU Usage', 'rgba(13, 110, 253, 1)');
const memoryChart = initChart(memoryCtx, 'Memory Usage', 'rgba(25, 135, 84, 1)');
const diskChart = initChart(diskCtx, 'Disk Usage', 'rgba(220, 53, 69, 1)');

// Network chart has two datasets
const networkChart = new Chart(networkCtx, {
    type: 'line',
    data: {
        labels: [],
        datasets: [
            {
                label: 'Network In',
                data: [],
                borderColor: 'rgba(13, 202, 240, 1)',
                backgroundColor: 'rgba(13, 202, 240, 0.2)',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            },
            {
                label: 'Network Out',
                data: [],
                borderColor: 'rgba(255, 193, 7, 1)',
                backgroundColor: 'rgba(255, 193, 7, 0.2)',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }
        ]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
            duration: 0
        },
        elements: {
            point: {
                radius: 0
            }
        }
    }
});

// WebSocket connection
let socket;
let reconnectAttempts = 0;
const maxReconnectAttempts = 5;
const reconnectDelay = 3000;

function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    socket = new WebSocket(`${protocol}//${host}/ws`);

    socket.onopen = function(e) {
        console.log("WebSocket connection established");
        document.getElementById('connectionStatus').className = 'alert alert-success';
        document.getElementById('connectionStatus').textContent = 'Connected to WebSocket server';
        reconnectAttempts = 0;
    };

    socket.onmessage = function(event) {
        const data = JSON.parse(event.data);
        updateDashboard(data);
    };

    socket.onclose = function(event) {
        if (event.wasClean) {
            console.log(`Connection closed cleanly, code=${event.code}, reason=${event.reason}`);
        } else {
            console.log('Connection died');
        }
        
        document.getElementById('connectionStatus').className = 'alert alert-danger';
        document.getElementById('connectionStatus').textContent = 'Disconnected. Attempting to reconnect...';
        
        if (reconnectAttempts < maxReconnectAttempts) {
            reconnectAttempts++;
            setTimeout(connectWebSocket, reconnectDelay);
        } else {
            document.getElementById('connectionStatus').textContent = 'Failed to reconnect. Please refresh the page.';
        }
    };

    socket.onerror = function(error) {
        console.error(`WebSocket error: ${error.message}`);
    };
}

function updateDashboard(data) {
    // Format timestamp
    const date = new Date(data.timestamp * 1000);
    const timeString = date.toLocaleTimeString();
    
    // Update numeric values
    document.getElementById('cpu-value').textContent = `${data.cpu_usage.toFixed(1)}%`;
    document.getElementById('memory-value').textContent = `${data.memory_usage.toFixed(1)}%`;
    document.getElementById('disk-value').textContent = `${data.disk_usage.toFixed(1)}%`;
    document.getElementById('network-in-value').textContent = `${data.network_in.toFixed(1)} MB`;
    document.getElementById('network-out-value').textContent = `${data.network_out.toFixed(1)} MB`;
    document.getElementById('connections-value').textContent = data.active_connections;
    document.getElementById('timestamp-value').textContent = timeString;
    
    // Update progress bars
    document.getElementById('cpu-progress').style.width = `${data.cpu_usage}%`;
    document.getElementById('cpu-progress').setAttribute('aria-valuenow', data.cpu_usage);
    document.getElementById('memory-progress').style.width = `${data.memory_usage}%`;
    document.getElementById('memory-progress').setAttribute('aria-valuenow', data.memory_usage);
    document.getElementById('disk-progress').style.width = `${data.disk_usage}%`;
    document.getElementById('disk-progress').setAttribute('aria-valuenow', data.disk_usage);
    
    // Update charts
    updateChart(cpuChart, timeString, data.cpu_usage);
    updateChart(memoryChart, timeString, data.memory_usage);
    updateChart(diskChart, timeString, data.disk_usage);
    
    // Network chart has two datasets
    updateNetworkChart(networkChart, timeString, data.network_in, data.network_out);
}

function updateChart(chart, label, value) {
    if (chart.data.labels.length > 15) {
        chart.data.labels.shift();
        chart.data.datasets[0].data.shift();
    }
    chart.data.labels.push(label);
    chart.data.datasets[0].data.push(value);
    chart.update();
}

function updateNetworkChart(chart, label, inValue, outValue) {
    if (chart.data.labels.length > 15) {
        chart.data.labels.shift();
        chart.data.datasets[0].data.shift();
        chart.data.datasets[1].data.shift();
    }
    chart.data.labels.push(label);
    chart.data.datasets[0].data.push(inValue);
    chart.data.datasets[1].data.push(outValue);
    chart.update();
}

// Initialize connection when page loads
window.addEventListener('load', connectWebSocket);