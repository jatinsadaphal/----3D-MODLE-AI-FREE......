// phones and small screens get lighter models, smaller maps and no extra passes
export const LITE = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
