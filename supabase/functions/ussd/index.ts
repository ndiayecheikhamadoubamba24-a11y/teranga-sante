// Fonction Edge : menu USSD (ex. *123#) pour les téléphones sans Internet. Voir docs/USSD.md.
// Format le plus courant des agrégateurs USSD : POST formulaire avec sessionId, serviceCode, phoneNumber, text
// (choix successifs séparés par « * », ex. « 1*3 »). Réponse en texte : « CON … » (le menu continue) ou « END … ».
// À adapter au format exact de l'opérateur ou de l'agrégateur retenu.
// Confidentialité : le numéro de l'appelant n'est ni lu, ni enregistré, ni journalisé.
// Secret requis : USSD_SECRET (partagé avec l'agrégateur, envoyé dans l'en-tête x-ussd-secret).
// Déploiement : supabase functions deploy ussd --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

type Centre = { name: string; district: string | null; phone: string | null; opening_hours: Record<string, [string, string]> | null };

const MAIN = 'CON Teranga Santé (gratuit, confidentiel)\n1. Trouver un centre de dépistage\n2. J’ai pris un risque (72 h)\n3. Le dépistage, comment ça marche\n4. Urgence';
const URGENCE = 'END Danger immédiat, violence, détresse : appelle le SAMU au 1515.';
const RISQUE = 'END Rapport sans préservatif ou préservatif craqué : un traitement d’urgence (TPE) peut empêcher le VIH. Va dans un centre de santé ou aux urgences le plus vite possible, au plus tard 72 h après.';
const DEPISTAGE = 'END Le dépistage du VIH est rapide, gratuit et confidentiel dans les centres partenaires. On ne te demande pas ton nom. Tape le code et choisis 1 pour trouver un centre.';

function openNow(h: Centre['opening_hours'], now = new Date()) {
  const dow = now.getUTCDay(); // Sénégal : UTC+0
  const key = dow === 0 ? 'sun' : dow === 6 ? 'sat' : 'mon-fri';
  const slot = h?.[key];
  if (!slot) return false;
  const hm = now.toISOString().slice(11, 16);
  return hm >= slot[0] && hm <= slot[1];
}

Deno.serve(async (req) => {
  const reply = (text: string) => new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const secret = Deno.env.get('USSD_SECRET');
  if (!secret || req.headers.get('x-ussd-secret') !== secret) return new Response('non autorisé', { status: 401 });

  const form = await req.formData().catch(() => null);
  const text = String(form?.get('text') ?? '').trim();
  const steps = text ? text.split('*') : [];

  if (steps.length === 0) return reply(MAIN);
  if (steps[0] === '2') return reply(RISQUE);
  if (steps[0] === '3') return reply(DEPISTAGE);
  if (steps[0] === '4') return reply(URGENCE);
  if (steps[0] !== '1') return reply('END Choix inconnu. Recommence en tapant le code.');

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: regions } = await admin.from('regions').select('id, name').order('name');
  const list = (regions ?? []) as { id: number; name: string }[];
  if (steps.length === 1) {
    // Choix de la région, par pages de 7 (un écran USSD est court).
    return reply('CON Ta région :\n' + list.slice(0, 7).map((r, i) => `${i + 1}. ${r.name}`).join('\n') + '\n8. Autres régions');
  }
  let pick = Number(steps[1]);
  if (pick === 8) {
    if (steps.length === 2) return reply('CON Ta région :\n' + list.slice(7, 14).map((r, i) => `${i + 1}. ${r.name}`).join('\n'));
    pick = 7 + Number(steps[2]);
  }
  const region = list[pick - 1];
  if (!region) return reply('END Région inconnue. Recommence en tapant le code.');
  const { data } = await admin.from('centres').select('name, district, phone, opening_hours').eq('region_id', region.id).limit(20);
  const centres = ((data ?? []) as Centre[]).sort((a, b) => Number(openNow(b.opening_hours)) - Number(openNow(a.opening_hours))).slice(0, 3);
  if (centres.length === 0) return reply(`END Pas encore de centre partenaire à ${region.name}. Va au centre de santé le plus proche : le dépistage y est confidentiel.`);
  return reply(`END Centres à ${region.name} :\n` + centres.map((c) => `- ${c.name}${c.district ? ` (${c.district})` : ''}${openNow(c.opening_hours) ? ', ouvert' : ''}${c.phone ? `, tél ${c.phone}` : ''}`).join('\n'));
});
