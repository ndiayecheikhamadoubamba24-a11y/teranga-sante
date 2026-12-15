import { Check, Headphones, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AudioRecorder, type Recording } from '../components/AudioRecorder';
import { Baobi } from '../components/Baobi';
import { Empty, Modal, useToast } from '../components/ui';
import { usePro } from '../lib/auth';
import { LANG_LABEL } from '../lib/format';
import { SCREEN_DIR, SCREEN_VOICES, VOICE_LANGS } from '../lib/screenVoices';
import { logAction, supabase, type I18n, type Lang } from '../lib/supabase';

// Type audio d'après l'extension, quand le navigateur ne le donne pas (vocaux WhatsApp .opus, .amr…).
const AUDIO_MIME: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm', amr: 'audio/amr', '3gp': 'audio/3gpp' };
const audioType = (blob: Blob, ext: string) => blob.type || AUDIO_MIME[ext] || 'audio/mpeg';

type Tab = 'articles' | 'quiz' | 'chatbot' | 'stories' | 'voix';
type Category = 'conseil' | 'actualite' | 'temoignage';
type Article = { id: string; title: I18n; body: I18n; illustration: string | null; published: boolean; category: Category; audio_path?: string | null; audio_lang?: Lang | null };
const CATEGORY_LABEL: Record<Category, string> = { conseil: 'Conseil', actualite: 'Publication', temoignage: 'Témoignage' };
type Story = { id: string; body: string; status: 'new' | 'published' | 'rejected'; created_at: string };
type Quiz = { id: string; statement: I18n; answer: boolean; explanation: I18n; topic: string | null; published: boolean; source?: 'manuel' | 'ia' };
type ChatOption = { label: I18n; next?: string; route?: string };
type Node = { id: string; message: I18n; options: ChatOption[]; published: boolean };
type Item = { kind: 'articles'; v: Article } | { kind: 'quiz'; v: Quiz } | { kind: 'chatbot'; v: Node };

const LANGS: Lang[] = ['fr', 'wo', 'ff'];
const MOODS = { baobi: 'happy', 'baobi-cheer': 'cheer', 'baobi-wave': 'wave', 'baobi-thumb': 'thumb' } as const;
const ROUTES = [
  { value: '/infirmieres', label: 'Liste des infirmières' },
  { value: '/discussion', label: 'Discussion avec une infirmière' },
  { value: '/carte', label: 'Carte des centres' },
  { value: '/jeu', label: 'Jeu Vrai ou Faux' },
  { value: '/traitement', label: 'Rappel de traitement' },
];

const tr = (x: I18n | undefined) => x?.fr ?? '';
const missing = (x: I18n | undefined) => LANGS.filter((l) => !x?.[l]?.trim());

function Thumb({ mood = 'baobi' }: { mood?: string | null }) {
  return (
    <div style={{ width: 52, height: 52, borderRadius: 12, background: 'var(--sun-light)', display: 'grid', placeItems: 'center', overflow: 'hidden', flex: 'none' }}>
      <Baobi size={40} mood={MOODS[(mood ?? 'baobi') as keyof typeof MOODS] ?? 'happy'} />
    </div>
  );
}

// A6 — Bibliothèque de contenus : fiches, questions Vrai ou Faux, réponses du chatbot, aperçu mobile, brouillon/publié.
export default function Contents() {
  usePro();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('articles');
  const [articles, setArticles] = useState<Article[]>([]);
  const [quiz, setQuiz] = useState<Quiz[]>([]);
  const [nodes, setNodes] = useState<Node[]>([]);
  const [preview, setPreview] = useState<Item | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    const [a, q, n] = await Promise.all([
      supabase.from('articles').select('*').order('updated_at', { ascending: false }),
      supabase.from('quiz_questions').select('*').order('created_at', { ascending: false }),
      supabase.from('chatbot_nodes').select('*').order('id'),
    ]);
    setArticles((a.data as Article[]) ?? []);
    setQuiz((q.data as Quiz[]) ?? []);
    setNodes((n.data as Node[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const items: Item[] = tab === 'articles' ? articles.map((v) => ({ kind: 'articles' as const, v }))
    : tab === 'quiz' ? quiz.map((v) => ({ kind: 'quiz' as const, v }))
    : tab === 'chatbot' ? nodes.map((v) => ({ kind: 'chatbot' as const, v })) : [];
  const current = preview && preview.kind === tab ? preview : items[0] ?? null;

  const blank = (): Item => tab === 'articles'
    ? { kind: 'articles', v: { id: '', title: {}, body: {}, illustration: 'baobi', published: false, category: 'conseil' } }
    : tab === 'quiz'
      ? { kind: 'quiz', v: { id: '', statement: {}, answer: true, explanation: {}, topic: '', published: false } }
      : { kind: 'chatbot', v: { id: '', message: {}, options: [{ label: {}, next: 'root' }], published: false } };

  async function togglePublish(it: Item) {
    const table = it.kind === 'articles' ? 'articles' : it.kind === 'quiz' ? 'quiz_questions' : 'chatbot_nodes';
    const { error } = await supabase.from(table).update({ published: !it.v.published }).eq('id', it.v.id);
    if (error) return toast(error.message);
    logAction(`content.${it.v.published ? 'unpublish' : 'publish'}`, table, it.v.id);
    load();
  }

  return (
    <div className="page">
      <div className="page-head"><h1>Bibliothèque de contenus</h1></div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 300px', alignItems: 'start' }}>
        <section className="card">
          <div className="row" style={{ marginBottom: 12 }}>
            <div className="tabs spacer">
              <button className={tab === 'articles' ? 'active' : ''} onClick={() => setTab('articles')}>Infos santé</button>
              <button className={tab === 'quiz' ? 'active' : ''} onClick={() => setTab('quiz')}>Jeux</button>
              <button className={tab === 'chatbot' ? 'active' : ''} onClick={() => setTab('chatbot')}>Chatbot</button>
              <button className={tab === 'stories' ? 'active' : ''} onClick={() => setTab('stories')}>Témoignages reçus</button>
              <button className={tab === 'voix' ? 'active' : ''} onClick={() => setTab('voix')}>Voix de l’app</button>
            </div>
            {tab === 'quiz' && <button className="btn blue" onClick={() => setGenerating(true)}><Sparkles size={18} /> Générer avec l’IA</button>}
            {tab !== 'stories' && tab !== 'voix' && <button className="btn" onClick={() => setEditing(blank())}><Plus size={18} /> Créer</button>}
          </div>
          {tab === 'stories' && <StoriesPanel onDraft={(v) => { setTab('articles'); load(); setEditing({ kind: 'articles', v }); }} />}
          {tab === 'voix' && <ScreenVoicesPanel />}
          {tab !== 'stories' && tab !== 'voix' && items.length === 0 && <Empty title="Rien ici pour l’instant" hint="Crée un premier contenu : il restera en brouillon jusqu’à sa publication." />}
          {items.map((it) => {
            const title = it.kind === 'articles' ? tr(it.v.title) : it.kind === 'quiz' ? tr(it.v.statement) : `${it.v.id} — ${tr(it.v.message)}`;
            const sub = it.kind === 'quiz' ? `Réponse : ${it.v.answer ? 'Vrai' : 'Faux'}${it.v.topic ? ` · ${it.v.topic}` : ''}` : it.kind === 'chatbot' ? `${it.v.options.length} bouton(s)` : `${CATEGORY_LABEL[it.v.category] ?? 'Conseil'}${it.v.audio_path ? ' · audio' : ''} · ${tr(it.v.body).slice(0, 70)}`;
            const miss = missing(it.kind === 'articles' ? it.v.title : it.kind === 'quiz' ? it.v.statement : it.v.message);
            return (
              <div key={it.v.id} className="list-item" style={{ cursor: 'pointer', background: current?.v.id === it.v.id ? 'var(--cream)' : undefined }} onClick={() => setPreview(it)}>
                <Thumb mood={it.kind === 'articles' ? it.v.illustration : it.kind === 'quiz' ? 'baobi-thumb' : 'baobi-wave'} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
                  <div className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>
                  {it.kind === 'quiz' && it.v.source === 'ia' && (
                    <div className="small" style={{ color: 'var(--blue)', fontWeight: 600 }}>
                      <Sparkles size={12} style={{ verticalAlign: -1 }} /> Générée par l’IA{it.v.published ? ' · validée' : ' · à relire avant publication'}
                    </div>
                  )}
                  {miss.length > 0 && <div className="small" style={{ color: '#8a5a00' }}>À traduire : {miss.map((l) => LANG_LABEL[l]).join(', ')}</div>}
                </div>
                <button className={`pill ${it.v.published ? 'good' : 'warning'}`} style={{ border: 0 }} onClick={(e) => { e.stopPropagation(); togglePublish(it); }} title="Changer le statut">
                  {it.v.published ? 'Publié' : 'Brouillon'}
                </button>
                <button className="btn light sm" onClick={(e) => { e.stopPropagation(); setEditing(it); }}>Modifier</button>
              </div>
            );
          })}
        </section>

        <aside className="card" style={{ position: 'sticky', top: 90 }}>
          <h2 style={{ fontSize: 15, marginBottom: 10 }}>Aperçu sur mobile</h2>
          <PhonePreview item={editing ?? current} />
        </aside>
      </div>
      {generating && <GenerateModal onClose={() => setGenerating(false)} onDone={() => { setGenerating(false); setTab('quiz'); load(); }} />}
      {editing && <Editor item={editing} onChange={setEditing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </div>
  );
}

function PhonePreview({ item }: { item: Item | null }) {
  return (
    <div style={{ margin: '0 auto', width: 230, height: 440, borderRadius: 32, border: '8px solid var(--night)', background: 'var(--cream)', overflow: 'hidden', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: 14, gap: 10, textAlign: 'center' }}>
      {!item ? <span className="small muted">Sélectionne un contenu</span> : item.kind === 'articles' ? (
        <>
          <Baobi size={90} mood={MOODS[(item.v.illustration ?? 'baobi') as keyof typeof MOODS] ?? 'happy'} />
          <strong style={{ fontSize: 16 }}>{tr(item.v.title) || 'Titre de la fiche'}</strong>
          <p className="small" style={{ margin: 0, overflow: 'hidden' }}>{tr(item.v.body) || 'Texte de la fiche…'}</p>
        </>
      ) : item.kind === 'quiz' ? (
        <>
          <Baobi size={80} mood="thumb" />
          <div style={{ background: '#fff', borderRadius: 16, padding: 12, fontWeight: 700, boxShadow: 'var(--shadow)' }}>{tr(item.v.statement) || 'Affirmation…'}</div>
          <div className="row" style={{ width: '100%' }}>
            <span className="btn red sm" style={{ flex: 1 }}>Faux</span>
            <span className="btn sm" style={{ flex: 1 }}>Vrai</span>
          </div>
          <p className="small" style={{ margin: 0 }}><strong>{item.v.answer ? 'Vrai' : 'Faux'}</strong> — {tr(item.v.explanation)}</p>
        </>
      ) : (
        <>
          <div className="row" style={{ alignItems: 'flex-end' }}>
            <Baobi size={56} />
            <div style={{ background: '#fff', borderRadius: 14, padding: 10, fontSize: 12, textAlign: 'left', boxShadow: 'var(--shadow)' }}>{tr(item.v.message) || 'Message de Baobi…'}</div>
          </div>
          {item.v.options.map((o, i) => (
            <span key={i} style={{ border: '2px solid var(--border)', background: '#fff', borderRadius: 999, padding: '6px 12px', fontSize: 12, fontWeight: 600, width: '100%' }}>{tr(o.label) || 'Bouton'}</span>
          ))}
        </>
      )}
    </div>
  );
}

function I18nField({ label, value, onChange, multiline }: { label: string; value: I18n; onChange: (v: I18n) => void; multiline?: boolean }) {
  const [lang, setLang] = useState<Lang>('fr');
  const Comp = multiline ? 'textarea' : 'input';
  return (
    <div className="field">
      <div className="row">
        <label className="spacer">{label}</label>
        {LANGS.map((l) => (
          <button key={l} type="button" className={`pill ${lang === l ? 'good' : value[l]?.trim() ? 'muted' : 'warning'} no-dot`} style={{ border: 0 }} onClick={() => setLang(l)}>{l.toUpperCase()}</button>
        ))}
      </div>
      <Comp
        className={multiline ? 'textarea' : 'input'}
        value={value[lang] ?? ''}
        onChange={(e) => onChange({ ...value, [lang]: e.target.value })}
        placeholder={lang === 'fr' ? '' : `Traduction en ${LANG_LABEL[lang].toLowerCase()} (relue par un locuteur natif)`}
        aria-label={`${label} (${LANG_LABEL[lang]})`}
      />
    </div>
  );
}

function Editor({ item, onChange, onClose, onSaved }: { item: Item; onChange: (i: Item) => void; onClose: () => void; onSaved: () => void }) {
  const pro = usePro();
  const toast = useToast();
  const [isNew] = useState(() => !item.v.id);
  const set = <K extends Item['kind']>(patch: Partial<Extract<Item, { kind: K }>['v']>) => onChange({ ...item, v: { ...item.v, ...patch } } as Item);

  async function save(published?: boolean) {
    const v = { ...item.v, ...(published !== undefined ? { published } : {}) };
    let res;
    if (item.kind === 'articles') {
      const a = v as Article;
      if (!a.title.fr?.trim()) return toast('Le titre en français est obligatoire.');
      const row = { title: a.title, body: a.body, illustration: a.illustration, category: a.category, published: a.published, audio_path: a.audio_path ?? null, audio_lang: a.audio_path ? a.audio_lang ?? 'fr' : null, author_id: pro.id, updated_at: new Date().toISOString() };
      res = a.id ? await supabase.from('articles').update(row).eq('id', a.id) : await supabase.from('articles').insert(row);
    } else if (item.kind === 'quiz') {
      const q = v as Quiz;
      if (!q.statement.fr?.trim() || !q.explanation.fr?.trim()) return toast('L’affirmation et l’explication en français sont obligatoires.');
      const row = { statement: q.statement, answer: q.answer, explanation: q.explanation, topic: q.topic, published: q.published, author_id: pro.id };
      res = q.id ? await supabase.from('quiz_questions').update(row).eq('id', q.id) : await supabase.from('quiz_questions').insert(row);
    } else {
      const n = v as Node;
      if (!/^[a-z0-9_-]{2,30}$/.test(n.id)) return toast('Identifiant : 2 à 30 caractères (a-z, 0-9, - ou _).');
      if (!n.message.fr?.trim()) return toast('Le message en français est obligatoire.');
      res = await supabase.from('chatbot_nodes').upsert({ id: n.id, message: n.message, options: n.options, published: n.published });
    }
    if (res.error) return toast(res.error.message);
    logAction(`content.${item.kind}.save`, item.kind, item.v.id || 'new');
    toast('Contenu enregistré');
    onSaved();
  }

  async function remove() {
    if (!item.v.id || !confirm('Supprimer définitivement ce contenu ?')) return;
    const table = item.kind === 'articles' ? 'articles' : item.kind === 'quiz' ? 'quiz_questions' : 'chatbot_nodes';
    const { error } = await supabase.from(table).delete().eq('id', item.v.id);
    if (error) return toast(error.message);
    logAction(`content.${item.kind}.delete`, table, item.v.id);
    onSaved();
  }

  return (
    <Modal title={`${isNew ? 'Créer' : 'Modifier'} — ${item.kind === 'articles' ? 'fiche d’information' : item.kind === 'quiz' ? 'question Vrai ou Faux' : 'réponse du chatbot'}`} onClose={onClose}>
      {item.kind === 'articles' && (
        <>
          <div className="field"><label>Rubrique du site</label>
            <div className="row">
              <button type="button" className={`btn sm ${item.v.category === 'conseil' ? '' : 'light'}`} onClick={() => set<'articles'>({ category: 'conseil' })}>Conseil santé</button>
              <button type="button" className={`btn sm ${item.v.category === 'actualite' ? 'blue' : 'light'}`} onClick={() => set<'articles'>({ category: 'actualite' })}>Publication</button>
              <button type="button" className={`btn sm ${item.v.category === 'temoignage' ? 'orange' : 'light'}`} onClick={() => set<'articles'>({ category: 'temoignage' })}>Témoignage</button>
            </div>
            <span className="small muted">
              {item.v.category === 'temoignage'
                ? 'Une fois publié, le témoignage apparaît dans l’application (Moi → Conseils et témoignages). Vérifie qu’il ne permet de reconnaître personne.'
                : `Une fois publiée, la fiche apparaît sur le site vitrine (rubrique ${item.v.category === 'conseil' ? 'Conseils' : 'Publications'})${item.v.category === 'conseil' ? ' et dans l’application' : ''}.`}
            </span>
          </div>
          <I18nField label="Titre" value={item.v.title} onChange={(title) => set<'articles'>({ title })} />
          <I18nField label="Texte" value={item.v.body} onChange={(body) => set<'articles'>({ body })} multiline />
          <AudioField path={item.v.audio_path ?? null} lang={item.v.audio_lang ?? 'fr'} onChange={(audio_path, audio_lang) => set<'articles'>({ audio_path, audio_lang })} />
        </>
      )}
      {item.kind === 'quiz' && (
        <>
          <I18nField label="Affirmation" value={item.v.statement} onChange={(statement) => set<'quiz'>({ statement })} multiline />
          <div className="field"><label>Bonne réponse</label>
            <div className="row">
              <button type="button" className={`btn sm ${item.v.answer ? '' : 'light'}`} onClick={() => set<'quiz'>({ answer: true })}>Vrai</button>
              <button type="button" className={`btn sm ${!item.v.answer ? 'red' : 'light'}`} onClick={() => set<'quiz'>({ answer: false })}>Faux</button>
            </div>
          </div>
          <I18nField label="Explication courte" value={item.v.explanation} onChange={(explanation) => set<'quiz'>({ explanation })} multiline />
          <div className="field"><label htmlFor="qt">Thème</label><input id="qt" className="input" value={item.v.topic ?? ''} onChange={(e) => set<'quiz'>({ topic: e.target.value })} /></div>
        </>
      )}
      {item.kind === 'chatbot' && (
        <>
          <div className="field"><label htmlFor="ni">Identifiant</label><input id="ni" className="input" value={item.v.id} onChange={(e) => set<'chatbot'>({ id: e.target.value.toLowerCase() })} placeholder="ex : prep" /></div>
          <I18nField label="Message de Baobi" value={item.v.message} onChange={(message) => set<'chatbot'>({ message })} multiline />
          <div className="field"><label>Boutons de réponse</label>
            {item.v.options.map((o, i) => (
              <div key={i} className="row" style={{ alignItems: 'flex-start', background: 'var(--cream)', borderRadius: 12, padding: 8 }}>
                <div style={{ flex: 1 }}>
                  <I18nField label={`Bouton ${i + 1}`} value={o.label} onChange={(label) => { const options = [...item.v.options]; options[i] = { ...o, label }; set<'chatbot'>({ options }); }} />
                  <select className="select" style={{ marginTop: 6 }} aria-label="Destination" value={o.route ? `route:${o.route}` : `next:${o.next ?? ''}`} onChange={(e) => {
                    const [k, val] = e.target.value.split(':');
                    const options = [...item.v.options];
                    options[i] = { label: o.label, ...(k === 'route' ? { route: val } : { next: val }) };
                    set<'chatbot'>({ options });
                  }}>
                    <optgroup label="Réponse suivante">
                      {['root', 'proteger', 'depister', 'positif', 'prep', 'autotest'].map((id) => <option key={id} value={`next:${id}`}>{id}</option>)}
                    </optgroup>
                    <optgroup label="Ouvrir un module">
                      {ROUTES.map((r) => <option key={r.value} value={`route:${r.value}`}>{r.label}</option>)}
                    </optgroup>
                  </select>
                </div>
                <button type="button" className="icon-btn" aria-label="Retirer le bouton" onClick={() => set<'chatbot'>({ options: item.v.options.filter((_, j) => j !== i) })}><Trash2 size={16} /></button>
              </div>
            ))}
            {item.v.options.length < 4 && <button type="button" className="link" onClick={() => set<'chatbot'>({ options: [...item.v.options, { label: {}, next: 'root' }] })}><Plus size={14} /> Ajouter un bouton</button>}
          </div>
        </>
      )}
      <div className="banner info small">Les contenus de santé doivent être validés par une infirmière avant publication.</div>
      <div className="row">
        <button className="btn light" onClick={() => save(false)}>Enregistrer en brouillon</button>
        <button className="btn" onClick={() => save(true)}>Publier</button>
        <span className="spacer" />
        {item.v.id && item.kind !== 'chatbot' && <button className="btn red sm" onClick={remove}><Trash2 size={14} /> Supprimer</button>}
      </div>
    </Modal>
  );
}

/** Message d'erreur précis pour « Générer avec l'IA » : on distingue fonction absente, plantage, clé manquante, refus. */
async function explainQuizError(error: { message: string; context?: unknown }): Promise<string> {
  const res = error.context instanceof Response ? error.context : null;
  if (!res) {
    // Aucune réponse HTTP exploitable : la fonction n'existe pas sous ce nom, ou elle plante avant de répondre.
    return 'La fonction « ai-quiz » est introuvable ou ne démarre pas. Le plus souvent, elle n’est pas déployée : Supabase → Edge Functions doit lister « ai-quiz » (nom exact). Si elle y est, ouvre ses Logs pour voir l’erreur de démarrage.';
  }
  let body: { error?: string; message?: string; code?: string; reason?: string } = {};
  try { body = await res.clone().json(); } catch { /* corps non JSON */ }
  const detail = body.error ?? body.message ?? '';
  if (res.status === 404 || body.code === 'NOT_FOUND') return 'La fonction « ai-quiz » n’est pas déployée : Supabase → Edge Functions → Deploy a new function, nommée exactement ai-quiz (voir le README).';
  if (/GEMINI_API_KEY/.test(detail)) return 'La clé GEMINI_API_KEY manque : Supabase → Edge Functions → Secrets → ajouter GEMINI_API_KEY, puis réessayer (pas besoin de redéployer).';
  if (res.status === 401) return `Session refusée par la fonction (${detail || 'jeton invalide'}). Déconnecte-toi puis reconnecte-toi ; si ça continue, vérifie le réglage « Verify JWT » de la fonction ai-quiz.`;
  if (/IA indisponible \((400|403)\)/.test(detail)) {
    const r = body.reason ?? '';
    if (/API_KEY_INVALID|API key not valid/i.test(r)) return `${detail} : Google ne reconnaît pas la clé (API_KEY_INVALID). Crée une clé sur aistudio.google.com (elle commence par « AIza ») et remplace le secret GEMINI_API_KEY.`;
    if (/location is not supported|FAILED_PRECONDITION/i.test(r)) return `${detail} : Google refuse la région du serveur pour cette clé (${r}). Active la facturation sur le projet Google de la clé, ou utilise une clé d’un projet avec facturation.`;
    if (/SERVICE_DISABLED|has not been used|is disabled/i.test(r)) return `${detail} : l’API « Generative Language » n’est pas activée sur le projet Google de cette clé. Active-la dans Google Cloud, ou crée la clé depuis aistudio.google.com.`;
    return `${detail} : Google refuse la requête${r ? ` (${r})` : ''}. Vérifie la clé sur aistudio.google.com.`;
  }
  if (/IA indisponible \(429\)/.test(detail)) return `${detail} : quota Gemini dépassé. Réessaie plus tard ou passe à une clé avec facturation.`;
  if (/IA indisponible \(404\)/.test(detail)) return `${detail} : modèle Gemini introuvable. Retire ou corrige le secret GEMINI_MODEL (défaut : gemini-2.5-flash).`;
  return detail ? `${detail} (code ${res.status})` : `Erreur ${res.status} de la fonction « ai-quiz » : consulte ses Logs dans Supabase.`;
}

/** Génération de questions Vrai ou Faux par l'IA (Gemini, fonction serveur ai-quiz) : créées en brouillon. */
function GenerateModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [count, setCount] = useState(5);
  const [topic, setTopic] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('ai-quiz', { body: { count, topic } });
    setBusy(false);
    if (error) return toast(await explainQuizError(error));
    toast(`${data.inserted} question(s) générée(s) en brouillon : relis-les puis publie-les.`);
    onDone();
  };
  return (
    <Modal title="Générer des questions avec l’IA" onClose={onClose}>
      <div className="field">
        <label htmlFor="gq-c">Nombre de questions</label>
        <select id="gq-c" className="select" value={count} onChange={(e) => setCount(Number(e.target.value))}>
          {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="gq-t">Thème (facultatif)</label>
        <input id="gq-t" className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="ex : PrEP, autotest, idées reçues sur la transmission…" maxLength={80} />
      </div>
      <div className="banner info small">
        <span>Les questions sont créées en <strong>brouillon</strong>. Une infirmière doit vérifier chaque affirmation et son explication avant de la publier dans le jeu.</span>
      </div>
      <button className="btn lg blue" disabled={busy} onClick={run}><Sparkles size={18} /> {busy ? 'Génération en cours…' : `Générer ${count} questions`}</button>
    </Modal>
  );
}

/** Enregistrement audio d'une fiche (bucket public « audio ») : pour les jeunes qui lisent peu, en wolof ou en pulaar. */
function AudioField({ path, lang, onChange }: { path: string | null; lang: Lang; onChange: (path: string | null, lang: Lang | null) => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const url = path ? supabase.storage.from('audio').getPublicUrl(path).data.publicUrl : null;
  const upload = async (file: Blob | undefined, ext = 'm4a') => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast('Fichier trop lourd : 10 Mo au maximum.');
    setBusy(true);
    if (file instanceof File) ext = (file.name.split('.').pop() || ext).toLowerCase();
    const name = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from('audio').upload(name, file, { contentType: audioType(file, ext) });
    setBusy(false);
    if (error) return toast(/bucket/i.test(error.message) ? 'Stockage audio absent : exécutez la migration 20261126000000_enrichment.sql.' : error.message);
    onChange(name, lang);
  };
  return (
    <div className="field">
      <label><Headphones size={14} style={{ verticalAlign: -2 }} /> Version audio (facultatif)</label>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <select className="select" style={{ width: 'auto' }} value={lang} onChange={(e) => onChange(path, e.target.value as Lang)} aria-label="Langue de l’enregistrement">
          {LANGS.map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
        </select>
        <AudioRecorder disabled={busy} onDone={(r: Recording) => upload(r.blob, r.ext)} onError={toast} />
        <label className="btn light sm" style={{ cursor: busy ? 'default' : 'pointer' }}>
          <Upload size={14} /> {busy ? 'Envoi…' : 'Importer un vocal'}
          <input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.webm,.amr,.3gp" hidden disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} aria-label="Importer un fichier audio" />
        </label>
        {path && <button type="button" className="btn light sm" onClick={() => onChange(null, null)}><X size={14} /> Retirer</button>}
      </div>
      {url && <audio controls src={url} style={{ width: '100%', marginTop: 8 }} />}
      <span className="small muted">Lecture à voix haute du texte : enregistrez directement au micro, ou importez un vocal déjà enregistré (MP3, M4A, WhatsApp, etc. ; 10 Mo max). Publique, comme la fiche.</span>
    </div>
  );
}

/** Propositions de témoignage envoyées par les jeunes : relire, puis préparer un témoignage (brouillon) ou refuser. */
function StoriesPanel({ onDraft }: { onDraft: (a: Article) => void }) {
  const toast = useToast();
  const [stories, setStories] = useState<Story[] | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from('story_submissions').select('id, body, status, created_at').order('created_at', { ascending: false }).limit(100);
    if (error) toast(/story_submissions/.test(error.message) ? 'Base de données pas à jour : exécutez la migration 20261126000000_enrichment.sql.' : error.message);
    setStories((data as Story[]) ?? []);
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const decide = async (s: Story, status: Story['status']) => {
    const { error } = await supabase.from('story_submissions').update({ status }).eq('id', s.id);
    if (error) return toast(error.message);
    logAction(`content.story.${status}`, 'story_submissions', s.id);
    if (status === 'published') onDraft({ id: '', title: { fr: '' }, body: { fr: s.body }, illustration: 'baobi', published: false, category: 'temoignage' });
    else load();
  };

  if (stories === null) return null;
  if (stories.length === 0) return <Empty title="Aucun témoignage reçu" hint="Les jeunes peuvent proposer leur histoire depuis l’application (Moi → Conseils et témoignages)." />;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="banner warning small">Relisez chaque histoire : retirez tout ce qui permettrait de reconnaître quelqu’un, et ne publiez pas un texte qui pourrait faire du tort.</div>
      {stories.map((s) => (
        <div key={s.id} className="card" style={{ padding: 14, boxShadow: 'none', border: '1px solid var(--border)' }}>
          <div className="row" style={{ marginBottom: 6 }}>
            <span className="small muted spacer">Reçu le {new Date(s.created_at).toLocaleDateString('fr-FR')}</span>
            <span className={`pill ${s.status === 'new' ? 'warning' : s.status === 'published' ? 'good' : 'muted'}`}>{s.status === 'new' ? 'À relire' : s.status === 'published' ? 'Retenu' : 'Refusé'}</span>
          </div>
          <p style={{ whiteSpace: 'pre-wrap', margin: '0 0 10px' }}>{s.body}</p>
          {s.status === 'new' && (
            <div className="row" style={{ gap: 8 }}>
              <button className="btn sm" onClick={() => decide(s, 'published')}><Check size={16} /> Préparer un témoignage</button>
              <button className="btn light sm" onClick={() => decide(s, 'rejected')}><X size={16} /> Ne pas retenir</button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/** Voix des écrans de l'application (bouton « Écouter ») en wolof et en pulaar : enregistrées ici, jouées par l'app sans nouvelle version. */
function ScreenVoicesPanel() {
  const toast = useToast();
  const [files, setFiles] = useState<Record<string, string> | null>(null); // "wo/risque" -> nom du fichier
  const [busy, setBusy] = useState<string | null>(null);
  const [lang, setLang] = useState<(typeof VOICE_LANGS)[number]>('wo');

  const load = useCallback(async () => {
    const out: Record<string, string> = {};
    for (const l of VOICE_LANGS) {
      const { data, error } = await supabase.storage.from('audio').list(`${SCREEN_DIR}/${l}`, { limit: 200 });
      if (error) { toast(/bucket/i.test(error.message) ? 'Stockage audio absent : exécutez la migration 20261126000000_enrichment.sql.' : error.message); break; }
      for (const f of data ?? []) out[`${l}/${f.name.replace(/\.[^.]+$/, '')}`] = `${f.name}?v=${encodeURIComponent(f.updated_at ?? '')}`;
    }
    setFiles(out);
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const remove = async (key: string) => {
    const name = files?.[`${lang}/${key}`]?.split('?')[0];
    if (name) await supabase.storage.from('audio').remove([`${SCREEN_DIR}/${lang}/${name}`]);
  };
  const save = async (key: string, blob: Blob, ext: string, quiet = false) => {
    if (blob.size > 10 * 1024 * 1024) return toast('Fichier trop lourd : 10 Mo au maximum.');
    setBusy(key);
    await remove(key); // un seul fichier par écran et par langue
    const { error } = await supabase.storage.from('audio').upload(`${SCREEN_DIR}/${lang}/${key}.${ext}`, blob, { contentType: audioType(blob, ext), upsert: true });
    setBusy(null);
    if (error) return toast(error.message);
    logAction('content.voice.save', 'audio', `${lang}/${key}`);
    if (quiet) return;
    toast('Enregistrement publié : il est déjà disponible dans l’application.');
    load();
  };
  // Import de plusieurs vocaux d'un coup : chaque fichier est rangé sur l'écran dont la clé est dans son nom (ex. « risque.mp3 »).
  const bulk = async (list: FileList | null) => {
    if (!list?.length) return;
    const keys = [...SCREEN_VOICES.map((v) => v.key)].sort((a, b) => b.length - a.length);
    const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s_]+/g, '-');
    let ok = 0; const unknown: string[] = [];
    for (const file of Array.from(list)) {
      const base = norm(file.name.replace(/\.[^.]+$/, ''));
      const key = keys.find((k) => base === k || base.endsWith(`-${k}`) || base.startsWith(`${k}-`)) ?? keys.find((k) => base.includes(k));
      if (!key) { unknown.push(file.name); continue; }
      await save(key, file, (file.name.split('.').pop() || 'm4a').toLowerCase(), true);
      ok++;
    }
    load();
    toast(`${ok} vocal(aux) importé(s)${unknown.length ? ` · non reconnus : ${unknown.join(', ')} (le nom du fichier doit contenir la clé de l’écran)` : ''}`);
  };
  const del = async (key: string) => {
    if (!window.confirm('Supprimer cet enregistrement ? L’application lira de nouveau le texte en français.')) return;
    setBusy(key);
    await remove(key);
    setBusy(null);
    logAction('content.voice.delete', 'audio', `${lang}/${key}`);
    load();
  };

  if (files === null) return null;
  const done = SCREEN_VOICES.filter((v) => files[`${lang}/${v.key}`]).length;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
        <div className="tabs">
          {VOICE_LANGS.map((l) => <button key={l} className={lang === l ? 'active' : ''} onClick={() => setLang(l)}>{LANG_LABEL[l]}</button>)}
        </div>
        <span className="small muted spacer">{done} / {SCREEN_VOICES.length} écrans enregistrés en {LANG_LABEL[lang].toLowerCase()}</span>
        <label className="btn sm" style={{ cursor: 'pointer' }}>
          <Upload size={14} /> Importer plusieurs vocaux
          <input type="file" multiple accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.webm,.amr,.3gp" hidden onChange={(e) => { bulk(e.target.files); e.target.value = ''; }} />
        </label>
      </div>
      <p className="small muted" style={{ margin: 0 }}>
        Lisez le texte dans la langue choisie, au calme, à 20 cm du micro. Dès l’enregistrement publié, le bouton « Écouter » de l’application
        le joue aux jeunes qui ont choisi cette langue (sans nouvelle version de l’app). Faites valider la traduction par un soignant.
        Vocaux déjà enregistrés (téléphone, WhatsApp…) : bouton « Importer » sur chaque écran, ou « Importer plusieurs vocaux »
        en nommant chaque fichier avec la clé de l’écran (ex. <code>risque.mp3</code>, <code>autotest-0.m4a</code>).
      </p>
      {SCREEN_VOICES.map((v) => {
        const f = files[`${lang}/${v.key}`];
        const url = f ? `${supabase.storage.from('audio').getPublicUrl(`${SCREEN_DIR}/${lang}/${f.split('?')[0]}`).data.publicUrl}?${f.split('?')[1]}` : null;
        return (
          <div key={v.key} className="card" style={{ padding: 16, display: 'grid', gap: 8, boxShadow: 'none', border: '1px solid var(--border)' }}>
            <div className="row" style={{ gap: 8 }}>
              <strong className="spacer">{v.screen} <span className="small muted" style={{ fontWeight: 400 }}>· clé <code>{v.key}</code></span></strong>
              {f ? <span className="pill good">Enregistré</span> : <span className="pill muted">À enregistrer</span>}
            </div>
            <p className="small" style={{ margin: 0 }}>{v.text}</p>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <AudioRecorder disabled={busy === v.key} label={f ? 'Réenregistrer' : 'Enregistrer'} onDone={(r) => save(v.key, r.blob, r.ext)} onError={toast} />
              <label className="btn light sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Importer
                <input type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.webm,.amr,.3gp" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) save(v.key, file, (file.name.split('.').pop() || 'm4a').toLowerCase()); e.target.value = ''; }} />
              </label>
              {f && <button type="button" className="btn light sm" disabled={busy === v.key} onClick={() => del(v.key)}><Trash2 size={14} /> Supprimer</button>}
            </div>
            {url && <audio controls src={url} style={{ width: '100%' }} />}
          </div>
        );
      })}
    </div>
  );
}
