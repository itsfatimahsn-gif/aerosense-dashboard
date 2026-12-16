
/* ==========================================
   AEROSENSE - AIR QUALITY INTELLIGENCE
   Data Source: Open-Meteo Air Quality API
   Map: OpenStreetMap
========================================== */

const GEOCODING_API =
    "https://geocoding-api.open-meteo.com/v1/search";

const AIR_QUALITY_API =
    "https://air-quality-api.open-meteo.com/v1/air-quality";

const REFRESH_INTERVAL = 30 * 60 * 1000;

let selectedCity = {
    name: "Lahore",
    country: "Pakistan",
    latitude: 31.5204,
    longitude: 74.3587
};

let airData = null;
let airMap = null;
let cityMarker = null;

let pm25Chart = null;
let pollutantChart = null;

let isLoading = false;


/* ==========================================
   START DASHBOARD
========================================== */

document.addEventListener("DOMContentLoaded", () => {

    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });

    initializeMap();

    document.getElementById("searchButton")
        .addEventListener("click", searchCity);

    document.getElementById("citySearch")
        .addEventListener("keydown", event => {
            if (event.key === "Enter") {
                searchCity();
            }
        });

    loadAirQualityData();

    setInterval(loadAirQualityData, REFRESH_INTERVAL);

});


/* ==========================================
   INITIALIZE MAP
========================================== */

function initializeMap() {

    airMap = L.map("airQualityMap", {
        zoomControl: true
    }).setView(
        [selectedCity.latitude, selectedCity.longitude],
        9
    );

    L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
            maxZoom: 19
        }
    ).addTo(airMap);

    cityMarker = L.marker([
        selectedCity.latitude,
        selectedCity.longitude
    ]).addTo(airMap);

    cityMarker.bindPopup("Lahore, Pakistan");

}


/* ==========================================
   SEARCH CITY
========================================== */

async function searchCity() {

    const input =
        document.getElementById("citySearch");

    const message =
        document.getElementById("searchMessage");

    const cityName = input.value.trim();

    if (cityName.length < 2) {
        message.textContent =
            "Please enter at least 2 characters.";
        return;
    }

    message.textContent = "Searching city...";

    try {

        const url = new URL(GEOCODING_API);

        url.search = new URLSearchParams({
            name: cityName,
            count: 1,
            language: "en",
            format: "json"
        });

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error("City search failed.");
        }

        const data = await response.json();

        if (!data.results || !data.results.length) {
            throw new Error("City not found. Try another name.");
        }

        const place = data.results[0];

        selectedCity = {
            name: place.name,
            country: place.country || "",
            latitude: place.latitude,
            longitude: place.longitude
        };

        document.getElementById("selectedCity").textContent =
            `Current location: ${selectedCity.name}, ${selectedCity.country}`;

        message.textContent = "";

        loadAirQualityData();

    } catch (error) {

        message.textContent = error.message;

    }

}


/* ==========================================
   FETCH AIR QUALITY DATA
========================================== */

async function loadAirQualityData() {

    if (isLoading) return;

    isLoading = true;

    const status =
        document.getElementById("connectionStatus");

    status.textContent =
        "Fetching environmental data...";

    try {

        const url = new URL(AIR_QUALITY_API);

        url.search = new URLSearchParams({
            latitude: selectedCity.latitude,
            longitude: selectedCity.longitude,

            current: [
                "us_aqi",
                "european_aqi",
                "pm2_5",
                "pm10",
                "carbon_monoxide",
                "nitrogen_dioxide",
                "sulphur_dioxide",
                "ozone",
                "dust"
            ].join(","),

            hourly: [
                "us_aqi",
                "pm2_5",
                "pm10",
                "nitrogen_dioxide",
                "ozone",
                "carbon_monoxide",
                "sulphur_dioxide",
                "dust"
            ].join(","),

            forecast_days: 5,
            timezone: "auto"
        });

        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(
                `Air Quality API Error: ${response.status}`
            );
        }

        const data = await response.json();

        if (!data.current || !data.hourly) {
            throw new Error("Invalid air quality data.");
        }

        airData = data;

        updateAirQualityOverview();
        updatePollutionCards();
        updateAirQualityCharts();
        generateAirInsights();
        updateForecast();
        updateMapLocation();

        status.textContent =
            "Connected successfully • Environmental data retrieved";

        document.getElementById("lastUpdated").textContent =
            new Date().toLocaleTimeString();

    }

    catch (error) {

        console.error("Air Quality API Error:", error);

        status.textContent =
            "Unable to retrieve data. Please check your internet connection.";

        document.getElementById("searchMessage").textContent =
            error.message;

    }

    finally {

        isLoading = false;

    }

}


/* ==========================================
   DATA HELPERS
========================================== */

function currentValue(variable) {

    const value = airData?.current?.[variable];

    return Number.isFinite(value) ? value : null;

}

function hourlyValues(variable) {

    return airData?.hourly?.[variable] || [];

}

function formatValue(value, decimals = 1) {

    return Number.isFinite(value)
        ? value.toFixed(decimals)
        : "--";

}

function aqiCategory(aqi) {

    if (!Number.isFinite(aqi)) {
        return {
            name: "Unavailable",
            color: "#94a3b8",
            description: "Air quality information is unavailable."
        };
    }

    if (aqi <= 50) {
        return {
            name: "Good",
            color: "#34d399",
            description: "Air quality is satisfactory. Air pollution poses little or no risk."
        };
    }

    if (aqi <= 100) {
        return {
            name: "Moderate",
            color: "#facc15",
            description: "Air quality is acceptable. Some unusually sensitive people may be affected."
        };
    }

    if (aqi <= 150) {
        return {
            name: "Unhealthy for Sensitive Groups",
            color: "#fb923c",
            description: "Sensitive groups may experience health effects."
        };
    }

    if (aqi <= 200) {
        return {
            name: "Unhealthy",
            color: "#fb5269",
            description: "Some members of the general public may experience health effects."
        };
    }

    if (aqi <= 300) {
        return {
            name: "Very Unhealthy",
            color: "#a78bfa",
            description: "Health alert: increased risk of health effects for everyone."
        };
    }

    return {
        name: "Hazardous",
        color: "#be123c",
        description: "Health warning: everyone may experience serious health effects."
    };

}


/* ==========================================
   AIR QUALITY OVERVIEW
========================================== */

function updateAirQualityOverview() {

    const aqi = currentValue("us_aqi");

    const category = aqiCategory(aqi);

    document.getElementById("aqiValue").textContent =
        formatValue(aqi, 0);

    document.getElementById("aqiCircleValue").textContent =
        formatValue(aqi, 0);

    document.getElementById("aqiCategory").textContent =
        category.name;

    document.getElementById("aqiDescription").textContent =
        category.description;

    document.getElementById("aqiCategory").style.color =
        category.color;

    document.getElementById("aqiCircleValue").style.color =
        category.color;

    document.querySelector(".aqi-circle").style.borderColor =
        category.color;

    document.getElementById("selectedCity").textContent =
        `Current location: ${selectedCity.name}, ${selectedCity.country}`;

}


/* ==========================================
   POLLUTANT CARDS
========================================== */

function updatePollutionCards() {

    document.getElementById("pm25Value").textContent =
        formatValue(currentValue("pm2_5"));

    document.getElementById("pm10Value").textContent =
        formatValue(currentValue("pm10"));

    document.getElementById("no2Value").textContent =
        formatValue(currentValue("nitrogen_dioxide"));

    document.getElementById("ozoneValue").textContent =
        formatValue(currentValue("ozone"));

    document.getElementById("coValue").textContent =
        formatValue(currentValue("carbon_monoxide"));

    document.getElementById("so2Value").textContent =
        formatValue(currentValue("sulphur_dioxide"));

    document.getElementById("no2DetailValue").textContent =
        formatValue(currentValue("nitrogen_dioxide"));

    document.getElementById("dustValue").textContent =
        formatValue(currentValue("dust"));

}


/* ==========================================
   AIR QUALITY CHARTS
========================================== */

function updateAirQualityCharts() {

    const times = hourlyValues("time");
    const pm25 = hourlyValues("pm2_5");

    const currentHour = times.findIndex(time =>
        new Date(time).getTime() >=
        new Date(airData.current.time).getTime()
    );

    const start = currentHour >= 0 ? currentHour : 0;

    const labels = times.slice(start, start + 24);
    const values = pm25.slice(start, start + 24);

    const chartLabels = labels.map(time =>
        new Date(time).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        })
    );

    const pm25ChartData = {
        labels: chartLabels,

        datasets: [{
            label: "PM2.5 (µg/m³)",
            data: values,

            borderColor: "#38bdf8",
            backgroundColor: "rgba(56,189,248,0.13)",

            borderWidth: 2,
            fill: true,
            tension: 0.35,
            pointRadius: 2
        }]
    };

    if (pm25Chart) {

        pm25Chart.data = pm25ChartData;
        pm25Chart.update("none");

    } else {

        pm25Chart = new Chart(
            document.getElementById("pm25Chart"),
            {
                type: "line",
                data: pm25ChartData,

                options: chartOptions("PM2.5 (µg/m³)")
            }
        );

    }


    const pollutantNames = [
        "PM2.5",
        "PM10",
        "NO₂",
        "Ozone",
        "CO",
        "SO₂"
    ];

    const pollutantValues = [
        currentValue("pm2_5"),
        currentValue("pm10"),
        currentValue("nitrogen_dioxide"),
        currentValue("ozone"),
        currentValue("carbon_monoxide"),
        currentValue("sulphur_dioxide")
    ];

    const pollutantData = {
        labels: pollutantNames,

        datasets: [{
            label: "Concentration (µg/m³)",
            data: pollutantValues,

            backgroundColor: [
                "#38bdf8",
                "#fb923c",
                "#a78bfa",
                "#34d399",
                "#facc15",
                "#fb7185"
            ],

            borderRadius: 6
        }]
    };

    if (pollutantChart) {

        pollutantChart.data = pollutantData;
        pollutantChart.update("none");

    } else {

        pollutantChart = new Chart(
            document.getElementById("pollutantChart"),
            {
                type: "bar",
                data: pollutantData,

                options: {
                    ...chartOptions("Concentration (µg/m³)"),
                    plugins: {
                        legend: {
                            display: false
                        }
                    }
                }
            }
        );

    }

}


/* ==========================================
   CHART OPTIONS
========================================== */

function chartOptions(axisTitle) {

    return {

        responsive: true,
        maintainAspectRatio: false,
        animation: false,

        plugins: {
            legend: {
                labels: {
                    color: "#cbd5e1",
                    usePointStyle: true
                }
            }
        },

        scales: {

            x: {
                ticks: {
                    color: "#94a3b8",
                    maxTicksLimit: 8
                },

                grid: {
                    display: false
                }
            },

            y: {
                beginAtZero: true,

                title: {
                    display: true,
                    text: axisTitle,
                    color: "#94a3b8"
                },

                ticks: {
                    color: "#94a3b8"
                },

                grid: {
                    color: "rgba(148,163,184,0.12)"
                }
            }

        }

    };

}


/* ==========================================
   AUTOMATIC ENVIRONMENTAL INSIGHTS
========================================== */

function generateAirInsights() {

    const aqi = currentValue("us_aqi");
    const pm25 = currentValue("pm2_5");
    const pm10 = currentValue("pm10");
    const ozone = currentValue("ozone");

    const category = aqiCategory(aqi);

    const insights = [

        {
            title: "Current Air Quality",
            description:
                `The current US AQI for ${selectedCity.name} is ${formatValue(aqi, 0)} (${category.name}).`
        },

        {
            title: "Fine Particle Pollution",
            description:
                `PM2.5 concentration is ${formatValue(pm25)} µg/m³.`
        },

        {
            title: "Coarse Particle Pollution",
            description:
                `PM10 concentration is ${formatValue(pm10)} µg/m³.`
        },

        {
            title: "Ozone Level",
            description:
                `Current ozone concentration is ${formatValue(ozone)} µg/m³.`
        },

        {
            title: "Health Guidance",
            description:
                category.name === "Good"
                    ? "Normal outdoor activities are generally suitable based on this AQI estimate."
                    : "People who are sensitive to air pollution should check local health guidance and consider reducing prolonged outdoor exertion."
        }

    ];

    document.getElementById("airInsights").innerHTML =
        insights.map((item, index) => `

            <div class="insight-item">

                <span class="insight-number">
                    ${String(index + 1).padStart(2, "0")}
                </span>

                <div>
                    <strong>${escapeHTML(item.title)}</strong>
                    <p>${escapeHTML(item.description)}</p>
                </div>

            </div>

        `).join("");

}


/* ==========================================
   FIVE DAY FORECAST
========================================== */

function updateForecast() {

    const times = hourlyValues("time");
    const aqiValues = hourlyValues("us_aqi");

    const dailyData = {};

    times.forEach((time, index) => {

        const aqi = aqiValues[index];

        if (!Number.isFinite(aqi)) return;

        const date = time.split("T")[0];

        if (!dailyData[date]) {
            dailyData[date] = [];
        }

        dailyData[date].push(aqi);

    });

    const forecastDates = Object.keys(dailyData).slice(0, 5);

    const container =
        document.getElementById("forecastGrid");

    if (!forecastDates.length) {
        container.innerHTML =
            "<p>Forecast data unavailable.</p>";
        return;
    }

    container.innerHTML = forecastDates.map(date => {

        const values = dailyData[date];

        const average =
            values.reduce((sum, value) => sum + value, 0) /
            values.length;

        const category = aqiCategory(average);

        const day = new Date(date + "T12:00:00")
            .toLocaleDateString("en-US", {
                weekday: "short",
                day: "numeric"
            });

        return `

            <article class="forecast-card">

                <h3>${day}</h3>

                <h2 style="color:${category.color}">
                    ${Math.round(average)}
                </h2>

                <p>${escapeHTML(category.name)}</p>

                <small>Average US AQI</small>

            </article>

        `;

    }).join("");

}


/* ==========================================
   UPDATE MAP LOCATION
========================================== */

function updateMapLocation() {

    if (!airMap || !cityMarker) return;

    const latitude = selectedCity.latitude;
    const longitude = selectedCity.longitude;

    airMap.setView([latitude, longitude], 9);

    cityMarker.setLatLng([latitude, longitude]);

    cityMarker.bindPopup(`
        <strong>${escapeHTML(selectedCity.name)}</strong>
        <br>
        ${escapeHTML(selectedCity.country)}
        <br>
        US AQI: ${formatValue(currentValue("us_aqi"), 0)}
    `);

    cityMarker.openPopup();

}


/* ==========================================
   SECURITY HELPER
========================================== */

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);

}
