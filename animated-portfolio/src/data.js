// Everything the page says about people, projects and tools. Components read from here.

export const person = {
  name: 'Samiul Shaikh',
  email: 'shaikhsamiul2005@gmail.com',
  resume: '/resume.pdf',
  github: 'https://github.com/ShaikhSamiul',
  linkedin: 'https://www.linkedin.com/in/shaikh-samiul-31a854271/',
};

/** Three objects stand for the three apps. `object` is the name of the 3D model. */
export const projects = [
  {
    id: 'document-analyzer',
    object: 'page',
    name: 'Document Analyzer',
    liveUrl: 'https://ai-rag-analyzer.vercel.app',
    githubUrl: 'https://github.com/ShaikhSamiul/ai-rag-analyzer',
  },
  {
    id: 'seat-booking',
    object: 'seat',
    name: 'Seat booking',
    liveUrl: 'https://seat-booking-system-nu.vercel.app',
    githubUrl: 'https://github.com/ShaikhSamiul/seat-booking-system',
  },
  {
    id: 'computer-shop',
    object: 'card',
    name: 'Computer shop',
    liveUrl: 'https://ams-react.vercel.app',
    githubUrl: 'https://github.com/ShaikhSamiul/AMS-React',
  },
];

export const project = Object.fromEntries(projects.map((item) => [item.id, item]));

/**
 * Four sections from the sample PDF of Document Analyzer, word for word.
 * `tag` is the label the app gave to a sentence before the model read it.
 */
export const handbook = [
  {
    title: '2. Working from home and abroad',
    sentences: [
      { tag: '2b', text: '2.3 You can work from another country for up to 20 working days per calendar year.' },
      { tag: '2c', text: 'Ask the people team at least six weeks ahead, because they have to check the tax and insurance rules.' },
      { tag: '2d', text: 'You need the right to work in that country, and we do not approve places with an official travel warning.' },
    ],
  },
  {
    title: '3. Holidays',
    sentences: [
      { tag: '1p', text: '3.5 If you fall ill during a holiday, you get those days back.' },
      { tag: '1q', text: 'Tell your team lead on the first day of the illness, and send the people team a doctor’s note within three working days of your return.' },
      { tag: '1r', text: 'Without a note, the days count as holiday.' },
    ],
  },
  {
    title: '7. Travel and expenses',
    sentences: [{ text: '7.2 We pay back what you spend on a work trip, up to these limits:' }],
    table: {
      head: ['Expense', 'Limit'],
      rows: [
        { cells: ['Hotel, per night', '140 euros'] },
        { tag: '1s', cells: ['Hotel in London, Paris or Zurich, per night', '190 euros'] },
        { tag: '1v', cells: ['Your own car, per kilometer', '0.35 euros'] },
      ],
    },
  },
  {
    title: '9. At the mill',
    sentences: [
      { tag: '1l', text: '9.3 Dogs are welcome in the offices on Fridays, up to three at a time.' },
      { tag: '1m', text: 'Put your dog on the list at reception by Wednesday.' },
      { tag: '1n', text: 'Dogs are never allowed in the press hall.' },
    ],
  },
];

/** The answers the app saved about that PDF, unchanged. Tags in square brackets point at sentences. */
export const savedAnswers = [
  {
    question: 'Can I bring my dog to work?',
    answer: 'Yes, dogs are welcome in the offices on Fridays, up to three at a time, provided you put your dog on the list at reception by Wednesday [1l, 1m]. However, dogs are never allowed in the press hall [1n].',
  },
  {
    question: 'What happens if I get ill on holiday?',
    answer: 'If you fall ill during a holiday, you get those vacation days back [1p]. To do this, you must inform your team lead on the first day of the illness and submit a doctor’s note to the people team within three working days of your return [1q]. If you do not provide a doctor’s note, the days will be counted as holiday [1r].',
  },
  {
    question: 'What can I spend on a hotel in Paris?',
    answer: 'For a hotel stay in Paris, the expense limit is 190 euros per night [1s].',
  },
  {
    question: 'Can I work from another country?',
    answer: 'Yes, you can work from another country for up to 20 working days per calendar year [2b]. You must ask the people team at least six weeks in advance so they can check tax and insurance rules [2c], you need the right to work in that destination country, and locations with official travel warnings are not approved [2d].',
  },
  {
    question: 'Is there a company car?',
    answer: 'The document does not seem to mention a company car, though it specifies an expense limit of 0.35 euros per kilometer for using your own car on a work trip [1v].',
  },
];

/**
 * Parts for the small PC builder, in the order you would build. The part names are made up
 * for this page; the rules that compare them are in lib/fit.js.
 */
export const parts = [
  {
    id: 'cabinet', name: 'Cabinet', rule: 'Its length decides which graphics card has room.',
    options: [{ label: 'White tower', note: 'cards up to 340 mm', cardLength: 340 }],
  },
  {
    id: 'power', name: 'Power supply', rule: 'It has to give more than the parts use at their busiest.',
    options: [{ label: '750 watts', watts: 750 }, { label: '450 watts', watts: 450 }],
  },
  {
    id: 'motherboard', name: 'Motherboard', rule: 'Its socket and memory type decide what else fits.',
    options: [{ label: 'AM5 board', note: 'DDR5 memory', socket: 'AM5', memory: 'DDR5' }],
  },
  {
    id: 'processor', name: 'Processor', rule: 'It must have the same socket as the board.',
    options: [{ label: '8 cores, AM5', socket: 'AM5', watts: 120 }, { label: '14 cores, LGA1851', socket: 'LGA1851', watts: 125 }],
  },
  {
    id: 'memory', name: 'RAM', rule: 'It must be the type the board takes.',
    options: [{ label: '32 GB, DDR5', type: 'DDR5' }, { label: '32 GB, DDR4', type: 'DDR4' }],
  },
  {
    id: 'storage', name: 'Storage', rule: 'A small drive that goes straight into the board.',
    options: [{ label: '1 TB NVMe drive' }],
  },
  {
    id: 'cooler', name: 'Cooling', rule: 'It needs a bracket for the processor’s socket.',
    options: [{ label: 'Tower cooler', note: 'AM4 and AM5', sockets: ['AM4', 'AM5'] }],
  },
  {
    id: 'graphics', name: 'Graphics card', rule: 'It must be shorter than the space in the cabinet.',
    options: [{ label: '324 mm, 285 watts', length: 324, watts: 285 }, { label: '358 mm, 360 watts', length: 358, watts: 360 }],
  },
];

export const uses = [
  { id: 'document-analyzer', name: 'Document Analyzer' },
  { id: 'seat-booking', name: 'Seat booking' },
  { id: 'computer-shop', name: 'Computer shop' },
  { id: 'this-page', name: 'This page' },
  { id: 'degree', name: 'My degree' },
];

/** Each tool with what it does in each project. Nothing is listed without a use. */
export const tools = [
  { name: 'React', for: { 'document-analyzer': 'the chat and the page viewer', 'seat-booking': 'the seat map', 'computer-shop': 'the shop and the admin panel', 'this-page': 'every section' } },
  { name: 'Python', for: { 'document-analyzer': 'the server', degree: 'coursework and practice' } },
  { name: 'Node.js', for: { 'seat-booking': 'the server', 'computer-shop': 'the server' } },
  { name: 'MongoDB', for: { 'seat-booking': 'keeps the bookings' } },
  { name: 'Next.js', for: { 'computer-shop': 'keeps the pages and the server in one app' } },
  { name: 'FastAPI', for: { 'document-analyzer': 'receives PDFs and sends answers' } },
  { name: 'Redis', for: { 'seat-booking': 'holds a seat for five minutes' } },
  { name: 'C++', for: { degree: 'data structures' } },
  { name: 'Express', for: { 'seat-booking': 'routes for seats and visitors' } },
  { name: 'Socket.io', for: { 'seat-booking': 'shows every change to everyone at once' } },
  { name: 'LangChain', for: { 'document-analyzer': 'splits the text into passages' } },
  { name: 'TypeScript', for: { 'computer-shop': 'the shop and the admin panel' } },
  { name: 'Postgres', for: { 'computer-shop': 'parts, orders and repairs' } },
  { name: 'Gemini', for: { 'document-analyzer': 'writes the answers' } },
  { name: 'Pinecone', for: { 'document-analyzer': 'finds the passages that match a question' } },
  { name: 'Java', for: { degree: 'coursework' } },
  { name: 'SQL', for: { degree: 'databases' } },
  { name: 'Tailwind CSS', for: { 'seat-booking': 'the styling', 'computer-shop': 'the styling', 'this-page': 'the styling' } },
  { name: 'PDF.js', for: { 'document-analyzer': 'draws the pages in the browser' } },
  { name: 'Firebase', for: { 'computer-shop': 'accounts and sign-in in 2025' } },
  { name: 'GSAP', for: { 'this-page': 'the motion' } },
  { name: 'Three.js', for: { 'computer-shop': 'the PC you put together', 'this-page': 'the page, the seats and the computer' } },
];

/** When each degree starts and ends, for the ruler: 2022.5 is the middle of 2022. The words about them are in `facts`. */
export const education = [
  { id: 'bca', from: 2022.5, to: 2025.42 },
  { id: 'mca', from: 2025.5, to: 2027.42 },
];
export const university = 'The Maharaja Sayajirao University of Baroda';

/**
 * Sentences that "Ask this page" can answer with. Each one is shown somewhere on the page by <Fact id>.
 * `asks` are questions it answers, in the words a visitor might use.
 */
export const facts = {
  who: { text: 'Full-stack developer and MCA student in Vadodara, India.', asks: ['Who are you?', 'What do you do?', 'Where do you live?', 'Where are you based?', 'Which city are you from?'] },
  role: { text: 'I’m looking for a software engineering role.', asks: ['Are you looking for a job?', 'Are you available for hire?', 'Are you open to work?', 'What kind of role do you want?', 'Can I hire you?'] },
  mca: { text: 'Master of Computer Applications, 2025 to 2027, with a CGPA of 8.16 so far.', asks: ['Where did you study?', 'What are you studying?', 'When do you graduate?', 'What is your CGPA?', 'What degree do you have?', 'When will you finish your master’s?', 'Do you have a master’s degree?'] },
  bca: { text: 'Bachelor of Computer Applications, 2022 to 2025, finished with a CGPA of 8.98.', asks: ['Where did you do your bachelor’s?', 'What was your bachelor’s grade?', 'What did you study before?', 'When did you finish your BCA?'] },
  strengths: { text: 'I mostly build with React, Node.js, Express and MongoDB, and I have a solid grip on C++, Python and data structures.', asks: ['What languages do you know?', 'What are your skills?', 'What is your tech stack?', 'Do you know Python?', 'Do you know C++?', 'Do you know data structures?', 'Which programming languages do you use?', 'What are you good at?'] },
  ai: { text: 'Lately I’ve been connecting AI models to web apps.', asks: ['Do you work with AI?', 'What is your experience with AI?', 'Have you used AI models?', 'Do you know machine learning?', 'What are you learning now?', 'What are you working on now?'] },
  analyzer: { text: 'Document Analyzer reads your PDF and answers questions about it.', asks: ['What is Document Analyzer?', 'What does the PDF app do?', 'Tell me about the RAG project', 'What AI project did you build?'] },
  tags: { text: 'Every sentence gets a short tag, such as 1q, before the model reads it, and the model has to name the tags it used.', asks: ['How do the citations work?', 'How does it find the exact sentence?', 'How do you stop the AI from making things up?', 'How does the highlighting work?', 'How are answers checked against the PDF?'] },
  privacy: { text: 'Each upload is kept apart from the others and deleted after a day at the latest.', asks: ['What happens to my PDF?', 'Do you keep my documents?', 'Is my PDF private?', 'Is my upload deleted?', 'Is my file stored?'] },
  tests: { text: 'Its 43 automated tests run on every push.', asks: ['Do you write tests?', 'How many tests are there?', 'Is there continuous integration?', 'Do you use CI?', 'How do you test your code?'] },
  hold: { text: 'Redis holds the seat for five minutes, and MongoDB keeps the booking.', asks: ['What did you use Redis for?', 'How long is a seat held?', 'Which database does the seat booking use?', 'How do you stop two people booking the same seat?', 'How do you prevent double booking?'] },
  sockets: { text: 'Socket.io tells every open window about each change, and if you leave, your seat is free again.', asks: ['Have you used WebSockets?', 'How does the seat map update live?', 'What happens if I close the window?', 'What did you use Socket.io for?', 'Have you built anything in real time?'] },
  shop: { text: 'AMS is an online computer shop where you can buy parts, have a PC built or book a repair.', asks: ['What is AMS?', 'What does the computer shop do?', 'Tell me about the PC builder', 'Have you built an online shop?', 'Can I book a repair?'] },
  team: { text: 'In 2025 I built the shop with one other developer.', asks: ['Did you work alone or in a team?', 'Have you worked in a team?', 'Who did you work with?', 'Did you build the shop yourself?', 'When did you build the shop?'] },
  online: { text: 'The shop is online, so you can try it yourself.', asks: ['Is the computer shop finished?', 'Is the computer shop online?', 'Can I try the shop?', 'Where can I see the computer shop?', 'Does the shop work?'] },
  contact: { text: 'Write to me at shaikhsamiul2005@gmail.com.', asks: ['How do I contact you?', 'What is your email address?', 'How can I reach you?', 'What is your phone number?', 'Where do I send a message?'] },
  resume: { text: 'My resume is a PDF you can open or print.', asks: ['Where is your resume?', 'Can I see your CV?', 'Can I download your resume?'] },
  code: { text: 'The code for all three apps is on GitHub.', asks: ['Where is your code?', 'Do you have a GitHub?', 'Can I see the source code?', 'Is it open source?'] },
  made: { text: 'I made this page with React, GSAP and Three.js, and every object on it is drawn by code.', asks: ['How did you make this page?', 'What is this website built with?', 'Did you download the 3D models?', 'How was this portfolio made?', 'What do you use for animation?'] },
};

export const suggestions = ['Are you looking for a job?', 'What did you use Redis for?', 'Where did you study?', 'Do you write tests?'];
