// Finds the sentence on this page that answers a question. It compares words: there is no AI in it.

const EMPTY = new Set(`a about all am an and any are as at be been but by can could did do does for from had has have he her him his how i if in into is it its
let me more my of on or our out please she should show so some tell than that the their them there these they this those to up us was we were what when where which
who whom whose why will with would you your yours samiul shaikh really actually ever get got give kind like need one page site thing use used using want
new now currently today ready right still already any anything something whats wheres whos hows im ive dont didnt cant youre`.split(/\s+/));

/** Words that mean the same here. Everything in a group counts as its first word. */
const SAME = [
  ['study', 'studied', 'studies', 'studying', 'student', 'university', 'college', 'school', 'degree', 'education', 'educated', 'qualification', 'graduate', 'graduated', 'graduation'],
  ['mca', 'master', 'masters'],
  ['bca', 'bachelor', 'bachelors', 'undergraduate'],
  ['grade', 'grades', 'cgpa', 'gpa', 'marks', 'score', 'scores', 'result', 'results'],
  ['job', 'jobs', 'role', 'roles', 'position', 'positions', 'hire', 'hiring', 'hireable', 'available', 'availability', 'vacancy', 'opportunity', 'opportunities', 'internship', 'employment', 'employ', 'open', 'looking', 'recruit', 'recruiter', 'career'],
  ['contact', 'email', 'mail', 'reach', 'write', 'message', 'talk', 'address', 'call', 'phone', 'touch'],
  ['live', 'lives', 'living', 'based', 'location', 'located', 'city', 'country', 'india', 'vadodara', 'baroda', 'gujarat'],
  ['resume', 'cv', 'curriculum'],
  ['github', 'repo', 'repository', 'repositories', 'source', 'code'],
  ['test', 'tests', 'testing', 'tested'],
  ['seat', 'seats', 'theatre', 'theater', 'cinema', 'ticket', 'tickets', 'booking', 'bookings', 'booked'],
  ['document', 'documents', 'pdf', 'pdfs', 'handbook', 'rag', 'analyzer', 'analyser'],
  ['shop', 'store', 'ecommerce', 'commerce', 'ams', 'computer', 'computers', 'pc', 'pcs', 'hardware'],
  ['team', 'alone', 'partner', 'together', 'solo', 'colleague', 'collaborate', 'collaboration', 'yourself'],
  ['language', 'languages', 'programming', 'skill', 'skills', 'technology', 'technologies', 'tech', 'stack', 'know', 'tools'],
  ['ai', 'model', 'models', 'gemini', 'llm', 'gpt', 'machine', 'artificial', 'intelligence'],
  ['mern', 'mongo', 'mongodb', 'node', 'nodejs', 'express', 'react', 'reactjs'],
  ['socket', 'sockets', 'websocket', 'websockets', 'socketio', 'realtime', 'live-updates'],
  ['cite', 'citation', 'citations', 'cites', 'quote', 'quotes', 'exact', 'proof'],
  ['delete', 'deleted', 'deletes', 'privacy', 'private', 'keep', 'keeps', 'stored', 'store-file', 'retention'],
];
const ALIAS = new Map(SAME.flatMap((group) => group.map((word) => [word, group[0]])));

const stem = (word) => {
  if (ALIAS.has(word)) return ALIAS.get(word);
  for (const end of ['ings', 'ing', 'edly', 'ies', 'ed', 'es', 's', 'ly']) {
    if (word.length > end.length + 2 && word.endsWith(end)) {
      const cut = word.slice(0, -end.length) + (end === 'ies' ? 'y' : '');
      if (ALIAS.has(cut)) return ALIAS.get(cut);
      return cut;
    }
  }
  return word;
};

export function words(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\p{M}’']/gu, '').replace(/c\+\+/g, 'cpp').replace(/\.js\b/g, 'js').replace(/socket\.io/g, 'socketio')
    .split(/[^\p{L}\p{N}]+/u).filter((word) => word && !EMPTY.has(word)).map(stem);
}

/**
 * `facts` is a list of { id, text, asks }. `asks` holds questions the sentence answers.
 * Returns a function: question in, best facts out, best one first. No good match gives an empty list.
 */
export function createFinder(facts) {
  const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const exact = new Map(facts.flatMap((fact) => (fact.asks ?? []).map((ask) => [plain(ask), fact])));
  const entries = facts.map((fact) => ({ fact, own: new Set(words(fact.text)), asks: (fact.asks ?? []).map((ask) => new Set(words(ask))) }));
  const spread = new Map();
  for (const { own, asks } of entries) for (const word of new Set([...own, ...asks.flatMap((ask) => [...ask])])) spread.set(word, (spread.get(word) ?? 0) + 1);
  const weight = (word) => Math.log(1 + entries.length / (spread.get(word) ?? 0.5));

  return function find(question) {
    const same = exact.get(plain(question));
    if (same) return [{ fact: same, score: 2 }];
    const wanted = [...new Set(words(question))];
    if (!wanted.length) return [];
    const total = wanted.reduce((sum, word) => sum + weight(word), 0);
    const share = (set) => wanted.reduce((sum, word) => sum + (set.has(word) ? weight(word) : 0), 0) / total;
    return entries
      .map(({ fact, own, asks }) => {
        // A known question counts for more when nothing in it is left over.
        const known = Math.max(0, ...asks.map((ask) => share(ask) * (0.72 + 0.28 * (wanted.filter((word) => ask.has(word)).length / Math.max(ask.size, 1)))));
        return { fact, score: Math.max(known * 1.15, share(own)) + 0.12 * Math.min(known, share(own)) };
      })
      .filter(({ score }) => score >= 0.55)
      .sort((a, b) => b.score - a.score);
  };
}
