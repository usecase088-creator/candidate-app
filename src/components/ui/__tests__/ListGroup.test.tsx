import { StyleSheet, Text } from 'react-native';

import { colors, fontSizes, radius, shadows, spacing } from '@/theme/tokens';
import { renderWithProviders, screen } from '@/test/render';

import { ListGroup } from '../ListGroup';
import { ListRow } from '../ListRow';

const flat = (s: unknown) => StyleSheet.flatten(s as never) ?? {};
// Separators are hidden from screen readers, so RNTL only finds them when asked to include hidden elements.
const HIDDEN = { includeHiddenElements: true };

function rows(n: number) {
  return Array.from({ length: n }, (_, i) => (
    <ListRow key={i} testID={`r${i}`} title={`Row ${i}`} onPress={() => {}} />
  ));
}

// D33: grouped lists are the website card on every platform (was D32: iOS inset grouped, Android flat with full-width
// hairlines; the client asked for cards with depth instead of flat sheets).
describe('ListGroup', () => {
  it('puts a separator between rows, none after the last', async () => {
    await renderWithProviders(<ListGroup testID="g">{rows(4)}</ListGroup>);
    expect(screen.getAllByTestId(/^g\.separator\./, HIDDEN)).toHaveLength(3);
    expect(screen.getByTestId('r3')).toBeOnTheScreen();
  });

  it('renders no separator for a single row and skips null children', async () => {
    await renderWithProviders(
      <ListGroup testID="g">
        {null}
        <ListRow testID="only" title="Only" />
        {false}
      </ListGroup>,
    );
    expect(screen.queryAllByTestId(/^g\.separator\./, HIDDEN)).toHaveLength(0);
    expect(screen.getByTestId('only')).toBeOnTheScreen();
  });

  it('renders the header as a section header and the footer as muted secondary text', async () => {
    await renderWithProviders(
      <ListGroup testID="g" header="Account" footer="Deleting removes your applications too.">
        {rows(1)}
      </ListGroup>,
    );
    expect(screen.getByRole('header', { name: 'Account' })).toBeOnTheScreen();
    expect(screen.getByTestId('g.header')).toBeOnTheScreen();
    const footer = screen.getByTestId('g.footer');
    expect(footer).toHaveTextContent('Deleting removes your applications too.');
    expect(flat(footer.props.style)).toMatchObject({
      fontSize: fontSizes.sm.fontSize,
      color: colors.mutedForeground,
    });
  });

  it('renders neither header nor footer when not given', async () => {
    await renderWithProviders(<ListGroup testID="g">{rows(1)}</ListGroup>);
    expect(screen.queryByTestId('g.header')).toBeNull();
    expect(screen.queryByTestId('g.footer')).toBeNull();
  });

  describe('D33 card (every platform)', () => {
    it('is a white radius-16 card with the faint edge and the card shadow, inset by the screen margin', async () => {
      await renderWithProviders(<ListGroup testID="a">{rows(2)}</ListGroup>);
      expect(flat(screen.getByTestId('a.list').props.style)).toMatchObject({
        backgroundColor: colors.surface,
        borderRadius: radius.card,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.cardEdge,
        boxShadow: shadows.card,
        marginHorizontal: spacing['4'],
        overflow: 'hidden',
      });
    });

    it('insets separators 16 by default and by separatorInset when given', async () => {
      await renderWithProviders(
        <>
          <ListGroup testID="a">{rows(2)}</ListGroup>
          <ListGroup testID="b" separatorInset={56}>
            {rows(2)}
          </ListGroup>
        </>,
      );
      expect(flat(screen.getByTestId('a.separator.0', HIDDEN).props.style)).toMatchObject({
        marginLeft: spacing['4'],
      });
      expect(flat(screen.getByTestId('b.separator.0', HIDDEN).props.style)).toMatchObject({ marginLeft: 56 });
    });
  });

  // Round 2 review: Settings headings (17 pt) were heavier than the 13-pt profile card titles one screen away.
  it('group headers use the compact 13/600 card-title size', async () => {
    await renderWithProviders(
      <ListGroup testID="g" header="Account">
        <Text>row</Text>
      </ListGroup>,
    );
    expect(StyleSheet.flatten(screen.getByRole('header', { name: 'Account' }).props.style)).toMatchObject({
      fontSize: fontSizes.md.fontSize,
    });
  });
});
