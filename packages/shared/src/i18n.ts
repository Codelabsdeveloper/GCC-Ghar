const hi: Record<string, string> = {
  "nav.home": "होम",
  "nav.homes": "घर",
  "nav.family": "परिवार",
  "nav.services": "सेवाएँ",
  "nav.requests": "अनुरोध",
  "nav.visits": "विज़िट",
  "nav.healthcare": "स्वास्थ्य",
  "nav.office": "ऑफिस",
  "nav.rentals": "किराया",
  "nav.billing": "भुगतान",
  "nav.support": "सहायता",
  "nav.emergency": "आपातकाल",
  "auth.signIn": "साइन इन",
  "auth.createAccount": "खाता बनाएँ",
  "auth.signOut": "साइन आउट",
  "common.save": "सहेजें",
  "common.cancel": "रद्द करें",
  "common.loading": "लोड हो रहा है",
  "common.empty": "अभी यहाँ कुछ नहीं है",
};

export function translate(locale: string | undefined, key: string, fallback: string): string {
  if (locale?.toLowerCase().startsWith("hi") && hi[key]) return hi[key];
  return fallback;
}
