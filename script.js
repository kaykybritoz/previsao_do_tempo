// ======================= CONFIGURAÇÕES =======================
let currentLat = null;
let currentLon = null;
let currentTimezone = 'auto';

// Mapeamento de weather codes para descrição + ícone
function getWeatherInterpretation(code, isDay = true) {
    if (code === 0) return isDay ? { desc: "Céu limpo", icon: "☀️", type: "clear" } : { desc: "Céu limpo", icon: "🌙", type: "clear" };
    if (code === 1) return { desc: "Predom. claro", icon: isDay ? "🌤️" : "🌙", type: "cloudy" };
    if (code === 2) return { desc: "Parcialmente nublado", icon: "⛅", type: "cloudy" };
    if (code === 3) return { desc: "Nublado", icon: "☁️", type: "cloudy" };
    if (code === 45 || code === 48) return { desc: "Nevoeiro", icon: "🌫️", type: "cloudy" };
    if ((code >= 51 && code <= 55) || (code >= 56 && code <= 57)) return { desc: "Garoa", icon: "🌧️", type: "rain" };
    if ((code >= 61 && code <= 65) || code === 66 || code === 67) return { desc: "Chuva", icon: "🌧️", type: "rain" };
    if (code >= 71 && code <= 77) return { desc: "Neve", icon: "❄️", type: "rain" };
    if ((code >= 80 && code <= 82)) return { desc: "Pancadas de chuva", icon: "🌦️", type: "rain" };
    if ((code >= 85 && code <= 86)) return { desc: "Neve fraca", icon: "🌨️", type: "rain" };
    if (code >= 95 && code <= 99) return { desc: "Tempestade", icon: "⛈️", type: "rain" };
    return { desc: "Variável", icon: "🌥️", type: "cloudy" };
}

// Define fundo dinâmico
function setBackgroundTheme(isDay, weatherType) {
    const body = document.body;
    if (isDay) {
        if (weatherType === "clear") body.className = "day-clear";
        else if (weatherType === "cloudy") body.className = "day-cloudy";
        else body.className = "day-rain";
    } else {
        if (weatherType === "clear") body.className = "night-clear";
        else if (weatherType === "cloudy") body.className = "night-cloudy";
        else body.className = "night-rain";
    }
}

// Verifica previsão de chuva nas próximas horas (mantido)
function getNextRainHour(hourlyData, timezone) {
    if (!hourlyData || !hourlyData.time) return null;
    const now = new Date();
    const times = hourlyData.time;
    const rainArr = hourlyData.rain;
    const precipProb = hourlyData.precipitation_probability;
    for (let i = 0; i < times.length; i++) {
        const hourTime = new Date(times[i]);
        const diffHours = (hourTime - now) / (1000 * 60 * 60);
        if (diffHours >= 0 && diffHours <= 36) {
            let rainValue = (rainArr && rainArr[i] !== undefined) ? rainArr[i] : 0;
            let prob = (precipProb && precipProb[i] !== undefined) ? precipProb[i] : 0;
            if (rainValue > 0 || prob >= 60) {
                const hourLocal = hourTime.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: timezone });
                return { hour: hourLocal, probability: prob };
            }
        }
    }
    return null;
}

// Busca coordenadas por nome da cidade
async function fetchCoordinates(cityName) {
    try {
        const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=pt&format=json`;
        const resp = await fetch(url);
        const data = await resp.json();
        if (data.results && data.results.length > 0) {
            const result = data.results[0];
            return { lat: result.latitude, lon: result.longitude, name: result.name, country: result.country };
        } else {
            throw new Error("Cidade não encontrada");
        }
    } catch (err) {
        throw new Error("Erro na busca da cidade");
    }
}

// Função principal
async function fetchWeatherData(lat, lon, cityDisplayName = null) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,rain,showers,snowfall,wind_speed_10m,wind_gusts_10m,cloud_cover,weather_code,uv_index,visibility&hourly=rain,precipitation_probability,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_sum,wind_speed_10m_max&forecast_days=7`;
    
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        
        const current = data.current;
        const hourly = data.hourly;
        const daily = data.daily;
        const timezone = data.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
        currentTimezone = timezone;
        
        const isDay = current.is_day === 1;
        const weatherCode = current.weather_code;
        const weatherInfo = getWeatherInterpretation(weatherCode, isDay);
        const weatherType = weatherInfo.type;
        
        setBackgroundTheme(isDay, weatherType);
        
        const nowLocal = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: timezone });
        const dayNightText = isDay ? "🌞 Dia" : "🌙 Noite";
        
        // Vento: velocidade + rajada
        const windSpeedKmh = (current.wind_speed_10m * 3.6).toFixed(1);
        const windGustKmh = current.wind_gusts_10m ? (current.wind_gusts_10m * 3.6).toFixed(1) : null;
        
        // Índice UV
        const uvIndex = current.uv_index !== undefined ? current.uv_index.toFixed(1) : "N/D";
        
        // Visibilidade (metros -> km)
        let visibilityKm = "N/D";
        if (current.visibility !== undefined) {
            visibilityKm = (current.visibility / 1000).toFixed(1) + " km";
        }
        
        // Chuva nas últimas 24h
        let rainLast24h = "0 mm";
        if (daily.precipitation_sum && daily.precipitation_sum.length > 0) {
            const sum = daily.precipitation_sum[0];
            rainLast24h = (sum !== undefined && sum !== null) ? `${sum.toFixed(1)} mm` : "0 mm";
        }
        
        let conditionSummary = "";
        if (weatherType === "clear") conditionSummary = "Ensolarado";
        else if (weatherType === "cloudy") conditionSummary = "Nublado";
        else conditionSummary = "Chuvoso";
        
        const nextRain = getNextRainHour(hourly, timezone);
        let rainAlertText = "☔ Sem previsão de chuva nas próximas horas.";
        if (nextRain) {
            rainAlertText = `⚠️ Possibilidade de chuva por volta das ${nextRain.hour} (probabilidade ~${nextRain.probability}%).`;
        }
        
        // HTML montado SEM os cards de Prob. Chuva e Direção do Vento
        const currentHtml = `
            <div class="location-date">
                <span class="city-name">📍 ${cityDisplayName || (data.timezone ? data.timezone.split('/').pop() : 'Localização')} (${lat.toFixed(2)}, ${lon.toFixed(2)})</span>
                <span class="time-info">🕒 ${nowLocal} • ${dayNightText}</span>
            </div>
            <div class="weather-main">
                <div class="temp-area">
                    <div class="temp-big">${Math.round(current.temperature_2m)}°C</div>
                    <div class="condition-text">${weatherInfo.icon} ${conditionSummary} • ${weatherInfo.desc}</div>
                    <div class="feels-like">Sensação térmica: ${Math.round(current.apparent_temperature)}°C</div>
                </div>
                <div class="extra-details">
                    <div class="detail-card"><div class="detail-label">💨 Vento</div><div class="detail-value">${windSpeedKmh} km/h</div><div class="detail-label">Rajada: ${windGustKmh ? windGustKmh+' km/h' : 'N/A'}</div></div>
                    <div class="detail-card"><div class="detail-label">💧 Umidade</div><div class="detail-value">${current.relative_humidity_2m}%</div></div>
                    <div class="detail-card"><div class="detail-label">☁️ Nebulosidade</div><div class="detail-value">${current.cloud_cover}%</div></div>
                    <div class="detail-card"><div class="detail-label">🌧️ Chuva agora</div><div class="detail-value">${current.rain > 0 ? current.rain+' mm' : '0 mm'}</div></div>
                    <div class="detail-card"><div class="detail-label">📊 Chuva 24h</div><div class="detail-value">${rainLast24h}</div></div>
                    <div class="detail-card"><div class="detail-label">☀️ Índice UV</div><div class="detail-value">${uvIndex}</div></div>
                    <div class="detail-card"><div class="detail-label">👁️ Visibilidade</div><div class="detail-value">${visibilityKm}</div></div>
                </div>
            </div>
            <div class="rain-alert">
                ${rainAlertText}
            </div>
        `;
        document.getElementById("currentWeather").innerHTML = currentHtml;
        
        // Previsão semanal
        const weekDays = daily.time.map((t, idx) => {
            const date = new Date(t);
            const dayName = date.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
            const maxTemp = Math.round(daily.temperature_2m_max[idx]);
            const minTemp = Math.round(daily.temperature_2m_min[idx]);
            const precipSum = daily.precipitation_sum[idx];
            const code = daily.weather_code[idx];
            const { icon } = getWeatherInterpretation(code, true);
            return `<div class="day-card">
                        <div class="day-name">${dayName}</div>
                        <div class="weather-icon">${icon}</div>
                        <div class="temp-max">${maxTemp}°</div>
                        <div class="temp-min">${minTemp}°</div>
                        <div class="precip">💧 ${precipSum !== undefined ? precipSum.toFixed(1) : 0} mm</div>
                    </div>`;
        }).join('');
        
        document.getElementById("weekForecast").innerHTML = weekDays;
        currentLat = lat;
        currentLon = lon;
        
    } catch (error) {
        console.error(error);
        document.getElementById("currentWeather").innerHTML = `<div class="loading">❌ Erro ao carregar dados: ${error.message}. Tente novamente.</div>`;
        document.getElementById("weekForecast").innerHTML = `<div class="loading">Falha na previsão semanal</div>`;
    }
}

// Geolocalização
function getUserLocationAndFetch() {
    if (!navigator.geolocation) {
        alert("Geolocalização não suportada. Usando local padrão (São Paulo)");
        fetchWeatherData(-23.5505, -46.6333, "São Paulo, BR");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            fetchWeatherData(lat, lon, `Sua localização (${lat.toFixed(2)}, ${lon.toFixed(2)})`);
        },
        (error) => {
            console.warn(error);
            alert("Não foi possível acessar localização. Usando coordenadas padrão (Rio de Janeiro)");
            fetchWeatherData(-22.9068, -43.1729, "Rio de Janeiro, BR");
        }
    );
}

// Busca por cidade
async function searchCityAndFetch() {
    const cityInput = document.getElementById("cityInput").value.trim();
    if (!cityInput) {
        alert("Digite o nome de uma cidade.");
        return;
    }
    try {
        const coords = await fetchCoordinates(cityInput);
        const displayName = `${coords.name}${coords.country ? ', '+coords.country : ''}`;
        await fetchWeatherData(coords.lat, coords.lon, displayName);
        document.getElementById("cityInput").value = "";
    } catch (err) {
        alert(err.message || "Cidade não encontrada. Tente outro nome.");
    }
}

// Eventos
window.addEventListener("load", () => {
    getUserLocationAndFetch();
    document.getElementById("searchBtn").addEventListener("click", searchCityAndFetch);
    document.getElementById("currentLocationBtn").addEventListener("click", () => {
        getUserLocationAndFetch();
    });
    const inputEl = document.getElementById("cityInput");
    inputEl.addEventListener("keypress", (e) => {
        if (e.key === "Enter") searchCityAndFetch();
    });
});