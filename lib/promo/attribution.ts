export const SOURCE_COOKIE = "hyrd_src";
/** Promo codes look like "p-x7k2m9qa"; anything else in the cookie is a referrer hostname. */
export const PROMO_CODE = /^p-[a-z0-9]{8}$/;
export const REFERRER_HOST = /^[a-z0-9.-]{3,100}$/;
