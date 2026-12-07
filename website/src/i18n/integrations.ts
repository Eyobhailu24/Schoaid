export const integrationMessages = {
  en: {
    title: 'Integrations', lead: 'See what needs configuration before launch.',
    notice: 'Configured means the required settings are present. Provider approval, credentials, callbacks, and real transactions still need to be verified with each provider.',
    configured: 'Configured', missing: 'Needs configuration', invalid: 'Check settings', missingKeys: 'Missing settings', callback: 'Callback URL',
    copy: 'Copy URL', copied: 'Copied', copyFailed: 'Select the URL to copy it.',
    discovery: 'Weekly discovery', database: 'Database & authentication', google: 'Google sign-in', facebook: 'Facebook sign-in', telegram: 'Telegram sign-in',
    email: 'Account email', stripe: 'Stripe subscriptions', telebirr: 'Direct Telebirr', manualPayment: 'Manual Telebirr review', storage: 'Private file storage', scanning: 'File scanning', ocr: 'Receipt text recognition', help: 'Help chatbot',
    discoveryNote: 'The worker checks sources every 7 days by default, or every 14 days when configured. Staff review every proposal before publication.',
    storageNote: 'Bucket permissions, browser upload CORS, private access, and file scanning must be verified on the selected storage account.',
  },
  am: {
    title: 'ግንኙነቶች', lead: 'ከምረቃ በፊት ማዋቀር የሚፈልጉትን ይመልከቱ።',
    notice: 'ተዋቅሯል ማለት አስፈላጊዎቹ ቅንብሮች አሉ ማለት ነው። የአቅራቢ ፈቃድ፣ ቁልፎች፣ የመመለሻ አገናኞችና እውነተኛ ግብይቶች ከአቅራቢው ጋር መረጋገጥ አለባቸው።',
    configured: 'ተዋቅሯል', missing: 'ማዋቀር ያስፈልጋል', invalid: 'ቅንብሮችን ይመልከቱ', missingKeys: 'የጎደሉ ቅንብሮች', callback: 'የመመለሻ አገናኝ',
    copy: 'አገናኝ ቅዳ', copied: 'ተቀድቷል', copyFailed: 'ለመቅዳት አገናኙን ይምረጡ።',
    discovery: 'ሳምንታዊ ፍለጋ', database: 'ውሂብ እና መግቢያ', google: 'በGoogle መግባት', facebook: 'በFacebook መግባት', telegram: 'በTelegram መግባት',
    email: 'የመለያ ኢሜይል', stripe: 'የStripe ምዝገባ', telebirr: 'ቀጥታ ቴሌብር', manualPayment: 'የቴሌብር ማረጋገጫ', storage: 'የግል ፋይል ማከማቻ', scanning: 'የፋይል ምርመራ', ocr: 'የደረሰኝ ጽሑፍ ማንበብ', help: 'የእርዳታ ቻትቦት',
    discoveryNote: 'ሠራተኛው በነባሪ በ7 ቀናት፣ ወይም ሲዋቀር በ14 ቀናት ምንጮችን ይፈትሻል። ሁሉም ሀሳቦች ከሕትመት በፊት በሠራተኞች ይገመገማሉ።',
    storageNote: 'የማከማቻ ፈቃድ፣ የአሳሽ CORS፣ የግል መዳረሻና የፋይል ምርመራ በተመረጠው መለያ መረጋገጥ አለባቸው።',
  },
} as const;
