import { defineParams } from '@sveltejs/kit/params';

export function matchLang(param: string) {
  return param === 'nl' || param === 'de' || param === 'en' ? param : undefined;
}

export const params = defineParams({ lang: matchLang });
