const CURRENCIES = ['INR','EUR','USD','AED','SGD','GBP','AUD','CAD','JPY','CHF','NZD','HKD','SAR','QAR'];
function isValidEmail(v){ return typeof v==='string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function isValidPan(v){ if(v===undefined||v===null||v==='') return true; return /^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(String(v).trim()); }
function isValidCurrency(v){ if(v===undefined||v===null||v==='') return true; return CURRENCIES.includes(String(v).toUpperCase()); }
function requireFields(obj, fields){ const missing=fields.filter(f=>obj[f]===undefined||obj[f]===null||String(obj[f]).trim()===''); return missing; }
module.exports={CURRENCIES,isValidEmail,isValidPan,isValidCurrency,requireFields};
