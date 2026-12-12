export const MOCK_CATALOG = [
  {
    id: 'mock-30q',
    title: '30 Questions',
    subtitle: '15 Minutes',
    questionCount: 30,
    durationMinutes: 15,
    secondsPerQuestion: 30,
    marksPerQuestion: 2,
    negativeMarks: 0.5,
    loader: () => import('./mocks/mock-30q.json'),
  },
];

export async function loadMockById(mockId) {
  const entry = MOCK_CATALOG.find((m) => m.id === mockId);
  if (!entry) {
    throw new Error(`Mock "${mockId}" not found.`);
  }
  const mod = await entry.loader();
  return mod.default || mod;
}
