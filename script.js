const ratesGrid = document.getElementById('ratesGrid');
const crossAmount = document.getElementById('crossAmount');
const crossFrom = document.getElementById('crossFrom');
const crossTo = document.getElementById('crossTo');
const crossResult = document.getElementById('crossResult');
const countryInput = document.getElementById('countryInput');
const searchBtn = document.getElementById('searchBtn');
const searchResult = document.getElementById('searchResult');
const historyList = document.getElementById('historyList');
const themeCycleBtn = document.getElementById('themeCycleBtn');

let marketRates = {}; 
let atlasDatabase = [];

// --- ЛОГИКА СМЕНЫ ТЕМЫ ---
const THEME_KEY = 'coinCompassTheme';
let currentTheme = parseInt(localStorage.getItem(THEME_KEY)) || 0;

function switchTheme(index) {
  document.body.className = `theme-${index}`;
  localStorage.setItem(THEME_KEY, index);
}

themeCycleBtn.addEventListener('click', () => {
  currentTheme = (currentTheme + 1) % 3;
  switchTheme(currentTheme);
});

switchTheme(currentTheme);

// --- ЗАГРУЗКА КУРСОВ (С РЕЗЕРВНЫМ API) ---
async function fetchMarketRates() {
  try {
    let payload = null;
    
    // Пробуем загрузить с основного сервера Cloudflare
    try {
      const response = await fetch('https://latest.currency-api.pages.dev/v1/currencies/kgs.json');
      if (response.ok) payload = await response.json();
    } catch (e) {
      console.warn("Основной API не ответил, пробуем резервный...");
    }

    // Если основной не сработал, пробуем через jsDelivr
    if (!payload) {
      const backupResponse = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/kgs.json');
      if (backupResponse.ok) payload = await backupResponse.json();
    }

    if (!payload || !payload.kgs) throw new Error("Не удалось получить данные");

    // Обрабатываем данные (в этом API они лежат в payload.kgs)
    marketRates = {};
    for (const [key, val] of Object.entries(payload.kgs)) {
      marketRates[key.toLowerCase()] = val;
    }
    
    renderCoinTable();
    calculateDirectExchange();
  } catch (error) {
    console.error("Ошибка загрузки курсов:", error);
    ratesGrid.innerHTML = '<p style="color:red;font-size:0.7rem;">Ошибка загрузки курсов. Проверьте интернет.</p>';
  }
}

function renderCoinTable() {
  const targets = ['usd', 'eur', 'kzt', 'rub', 'cny', 'jpy'];
  ratesGrid.innerHTML = '';
  
  targets.forEach(code => {
    const rate = marketRates[code];
    if (!rate) return;
    const price = (1 / rate).toFixed(2);
    
    const card = document.createElement('div');
    card.className = 'rate-card';
    card.innerHTML = `
      <div class="flag">${getCountryFlag(code)}</div>
      <h3>${code.toUpperCase()}</h3>
      <div class="price">${price} KGS</div>
    `;
    ratesGrid.appendChild(card);
  });
}

function getCountryFlag(code) {
  const flagsMap = { usd: '🇺🇸', eur: '🇪🇺', kzt: '🇰🇿', rub: '🇷🇺', cny: '🇨🇳', jpy: '🇯🇵' };
  return flagsMap[code] || '🏳️';
}

function calculateDirectExchange() {
  const amountVal = parseFloat(crossAmount.value) || 0;
  const sourceCurrency = crossFrom.value;
  const targetCurrency = crossTo.value;
  
  const sourceRateInKgs = sourceCurrency === 'KGS' ? 1 : (1 / marketRates[sourceCurrency.toLowerCase()]);
  const targetRateInKgs = targetCurrency === 'KGS' ? 1 : (1 / marketRates[targetCurrency.toLowerCase()]);
  
  if (!sourceRateInKgs || !targetRateInKgs) return;
  
  const amountInKgs = amountVal * sourceRateInKgs;
  const finalAmount = amountInKgs / targetRateInKgs;
  
  crossResult.value = finalAmount.toFixed(2);
}

crossAmount.addEventListener('input', calculateDirectExchange);
crossFrom.addEventListener('change', calculateDirectExchange);
crossTo.addEventListener('change', calculateDirectExchange);

// --- ЗАГРУЗКА СПРАВОЧНИКА СТРАН ---
async function loadAtlasDatabase() {
  try {
    const response = await fetch("https://cdn.jsdelivr.net/gh/mledoze/countries@master/countries.json");
    if (response.ok) atlasDatabase = await response.json();
  } catch (error) { 
    console.warn("Атлас не загружен"); 
  }
}

searchBtn.addEventListener('click', () => {
  const query = countryInput.value.trim().toLowerCase();
  if (!query) return;
  
  searchResult.classList.add('hidden');
  searchResult.innerHTML = 'Сканирование...';
  searchResult.classList.remove('hidden');

  let foundLocation = null;

  if (atlasDatabase.length > 0) {
    foundLocation = atlasDatabase.find(c => 
      (c.translations?.rus?.common && c.translations.rus.common.toLowerCase().includes(query)) ||
      (c.name.common && c.name.common.toLowerCase().includes(query))
    );
  }

  if (foundLocation) {
    const currencyCode = Object.keys(foundLocation.currencies || {})[0];
    const rate = marketRates[currencyCode.toLowerCase()];
    
    if (currencyCode && rate) {
      const locationName = foundLocation.translations?.rus?.common || foundLocation.name.common;
      const flagEmoji = foundLocation.cca2 ? foundLocation.cca2.toUpperCase().replace(/./g, char => String.fromCodePoint(127397 + char.charCodeAt())) : '🏳️';
      const price = (1 / rate).toFixed(2);

      searchResult.innerHTML = `
        <div>${flagEmoji} Локация: <span class="val">${locationName}</span></div>
        <div>Валюта: <span class="val">${currencyCode}</span></div>
        <div>Курс: 1 ${currencyCode} = <span class="val">${price} KGS</span></div>
      `;
    } else {
      searchResult.innerHTML = '<span style="color:red;">Курс для этой валюты недоступен</span>';
    }
  } else {
    searchResult.innerHTML = '<span style="color:red;">Локация не найдена</span>';
  }
});

countryInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') searchBtn.click();
});

// --- ЖУРНАЛ ОПЕРАЦИЙ ---
const JOURNAL_KEY = 'coinCompassJournal';

function renderJournalLog() {
  try {
    const logs = JSON.parse(localStorage.getItem(JOURNAL_KEY)) || [];
    historyList.innerHTML = logs.length ? '' : '<li>Журнал пуст...</li>';
    logs.forEach(record => {
      const listItem = document.createElement('li');
      listItem.textContent = record;
      historyList.appendChild(listItem);
    });
  } catch { 
    historyList.innerHTML = '<li>Ошибка чтения журнала</li>'; 
  }
}

function writeToJournal(text) {
  try {
    let logs = JSON.parse(localStorage.getItem(JOURNAL_KEY)) || [];
    logs.unshift(text); 
    if (logs.length > 5) logs.pop(); 
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(logs));
    renderJournalLog();
  } catch {}
}

let journalTimeout;
crossAmount.addEventListener('input', () => {
  clearTimeout(journalTimeout);
  journalTimeout = setTimeout(() => {
    const val = parseFloat(crossAmount.value);
    if (val > 0 && crossResult.value && !isNaN(crossResult.value)) {
      writeToJournal(`${val} ${crossFrom.value} ➔ ${crossResult.value} ${crossTo.value}`);
    }
  }, 1500); 
});

// Инициализация
loadAtlasDatabase();
fetchMarketRates();
renderJournalLog();