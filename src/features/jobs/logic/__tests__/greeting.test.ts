import { greetingOf } from '../greeting';

// Home's signed-in greeting (D36 item 10). Review 2026-12-20: many candidates are doctors, and "Dr. Priya Sharma" was
// greeted "Hi, Dr."; a name saved in capitals shouted "Hi, PRIYA".
describe('greetingOf', () => {
  it.each([
    ['Test User', 'Hi, Test'],
    ['  priya  sharma ', 'Hi, Priya'],
    ['Dr. Priya Sharma', 'Hi, Priya'],
    ['dr priya', 'Hi, Priya'],
    ['Prof. Dr. Anil Rao', 'Hi, Anil'],
    ['Mrs Meena', 'Hi, Meena'],
    ['PRIYA SHARMA', 'Hi, Priya'],
    ['McDonald Ray', 'Hi, McDonald'],
    ['Dr.', 'Hi there'],
    ['', 'Hi there'],
    [null, 'Hi there'],
    [undefined, 'Hi there'],
  ])('%p -> %p', (name, expected) => {
    expect(greetingOf(name)).toBe(expected);
  });
});
