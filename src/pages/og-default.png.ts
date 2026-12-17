import type { APIRoute } from 'astro';
import { renderSiteCard } from '../lib/cards';

export const GET: APIRoute = async () => new Response(await renderSiteCard(), { headers: { 'Content-Type': 'image/png' } });
