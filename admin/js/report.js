const reportRange = document.querySelector('#reportRange');
const reportError = document.querySelector('#reportError');
const reportLoading = document.querySelector('#reportLoading');
let stampsChart = null;
let signupsChart = null;
let requestSequence = 0;

function dateLabel(dateValue) {
  const date = new Date(`${dateValue}T12:00:00+05:30`);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata'
  }).format(date);
}

function updateMetrics(data) {
  document.querySelector('#reportNewCustomers').textContent = data.newCustomers;
  document.querySelector('#reportReturningCustomers').textContent = data.returningCustomers;
  document.querySelector('#reportTotalStamps').textContent = data.totalStamps;
  document.querySelector('#reportRewardsEarned').textContent = data.rewardsEarned;
  document.querySelector('#reportRewardsRedeemed').textContent = data.rewardsRedeemed;
  document.querySelector('#reportPendingRewards').textContent = data.pendingRewards;
  document.querySelector('#reportTotalCustomers').textContent = data.totalCustomers;
}

function renderCharts(dailySeries) {
  if (!window.Chart) {
    throw new Error('Chart.js could not be loaded. Check your connection and refresh.');
  }

  if (stampsChart) {
    stampsChart.destroy();
  }
  if (signupsChart) {
    signupsChart.destroy();
  }

  const labels = dailySeries.map((day) => dateLabel(day.date));
  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { intersect: false, mode: 'index' },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#29251f',
        padding: 11,
        titleFont: { size: 12 },
        bodyFont: { size: 12 }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { color: '#827d74', maxTicksLimit: 7, maxRotation: 0 }
      },
      y: {
        beginAtZero: true,
        grid: { color: '#efede8' },
        ticks: { color: '#827d74', precision: 0 }
      }
    }
  };

  stampsChart = new Chart(document.querySelector('#stampsChart'), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Stamps',
        data: dailySeries.map((day) => day.stamps),
        borderColor: '#6f4e37',
        backgroundColor: 'rgba(111, 78, 55, 0.12)',
        borderWidth: 2,
        fill: true,
        tension: 0.32,
        pointRadius: 2,
        pointHoverRadius: 5
      }]
    },
    options: commonOptions
  });

  signupsChart = new Chart(document.querySelector('#signupsChart'), {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'New customers',
        data: dailySeries.map((day) => day.newSignups),
        backgroundColor: '#79917b',
        borderRadius: 4,
        maxBarThickness: 26
      }]
    },
    options: commonOptions
  });
}

async function loadReport() {
  const sequence = ++requestSequence;
  reportError.hidden = true;
  reportLoading.hidden = false;

  try {
    const data = await AdminAPI.request(`/reports/summary?range=${encodeURIComponent(reportRange.value)}`);
    if (sequence !== requestSequence) {
      return;
    }
    updateMetrics(data);
    renderCharts(data.dailySeries);
    reportLoading.hidden = true;
  } catch (error) {
    if (sequence !== requestSequence) {
      return;
    }
    reportError.textContent = error.message || 'Report data could not be loaded.';
    reportError.hidden = false;
    reportLoading.hidden = true;
  }
}

reportRange.addEventListener('change', loadReport);
loadReport();
