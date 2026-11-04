/**
 * Utility functions for Thai Buddhist Era (พ.ศ.) and currency formatting
 */

/**
 * Convert Date or date string to Thai Buddhist Era formatted string
 * Example: 2024-11-04 -> "4 พ.ย. 2567" or full: "4 พฤศจิกายน 2567"
 */
export const formatThaiDate = (dateInput, formatType = 'medium') => {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (isNaN(date.getTime())) return '-';

  const day = date.getDate();
  const month = date.getMonth();
  const buddhistYear = date.getFullYear() + 543;

  const shortMonths = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];

  const fullMonths = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];

  const thaiDays = [
    'วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ',
    'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'
  ];

  if (formatType === 'short') {
    return `${day}/${month + 1}/${buddhistYear}`;
  }

  if (formatType === 'fullWithDay') {
    return `${thaiDays[date.getDay()]}ที่ ${day} ${fullMonths[month]} พ.ศ. ${buddhistYear}`;
  }

  if (formatType === 'full') {
    return `${day} ${fullMonths[month]} ${buddhistYear}`;
  }

  // Default: medium
  return `${day} ${shortMonths[month]} ${buddhistYear}`;
};

/**
 * Format currency in Thai Baht
 * Example: 15400 -> "15,400.00 บาท" or "15,400.00"
 */
export const formatCurrency = (amount, includeUnit = true) => {
  if (amount === null || amount === undefined || isNaN(amount)) return includeUnit ? '0.00 บาท' : '0.00';
  const formatted = Number(amount).toLocaleString('th-TH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return includeUnit ? `${formatted} บาท` : formatted;
};

/**
 * Convert standard year to Buddhist Year
 */
export const toBuddhistYear = (year) => {
  const y = Number(year);
  if (isNaN(y)) return '';
  return y > 2400 ? y : y + 543;
};

/**
 * Convert Buddhist Year to standard year
 */
export const fromBuddhistYear = (buddhistYear) => {
  const y = Number(buddhistYear);
  if (isNaN(y)) return '';
  return y > 2400 ? y - 543 : y;
};

/**
 * Get current Buddhist fiscal year
 * Thai government fiscal year starts on Oct 1 and ends on Sep 30
 */
export const getCurrentFiscalYear = () => {
  const now = new Date();
  const currentMonth = now.getMonth(); // 0-indexed: 9 is October
  const currentYear = now.getFullYear();
  // If month is October or later, fiscal year is next year
  const fiscalYearAD = currentMonth >= 9 ? currentYear + 1 : currentYear;
  return fiscalYearAD + 543;
};

/**
 * Generate an array of fiscal years for dropdowns (current +- 5 years)
 */
export const getFiscalYearOptions = (range = 5) => {
  const currentFY = getCurrentFiscalYear();
  const years = [];
  for (let i = currentFY + 1; i >= currentFY - range; i--) {
    years.push(i);
  }
  return years;
};

