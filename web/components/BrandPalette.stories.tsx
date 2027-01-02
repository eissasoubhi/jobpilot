import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from 'storybook/test';
import styles from './BrandPalette.stories.module.css';

const meta = {
  title: 'Design System/Core contracts/Brand palette',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reference: Story = {
  name: 'Palette V1 — référence',
  render: () => (
    <section className={styles.preview} aria-label="Palette de référence JobPilot">
      <h2>À vous de jouer</h2>
      <p className={styles.muted}>Examinez cette offre avant de décider de postuler.</p>
      <article className={styles.surface}>
        <h3>Développeur Symfony</h3>
        <p>Entreprise fictive · Paris</p>
        <span className={styles.selection}>Offre sélectionnée</span>
        <p><strong className={styles.success}>✓ Candidature prête</strong></p>
        <button type="button" className={styles.action}>Examiner l’offre</button>
      </article>
      <p className={styles.muted}>Exemple visuel uniquement. Aucune candidature n’est envoyée.</p>
    </section>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'À vous de jouer' })).toBeVisible();
    await expect(canvas.getByText('Examinez cette offre avant de décider de postuler.')).toBeVisible();
    await expect(canvas.getByText('Offre sélectionnée')).toBeVisible();
    await expect(canvas.getByText('✓ Candidature prête')).toBeVisible();
    const action = canvas.getByRole('button', { name: 'Examiner l’offre' });
    await expect(action).toBeEnabled();
    await expect(canvas.getAllByRole('button')).toHaveLength(1);
    await expect(action.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await expect(action.matches(':focus-visible')).toBe(true);
    const outline = getComputedStyle(action);
    await expect(outline.outlineStyle).toBe('solid');
    await expect(parseFloat(outline.outlineWidth)).toBeGreaterThanOrEqual(2);
    const preview = canvas.getByRole('region', { name: 'Palette de référence JobPilot' });
    await expect(preview.scrollWidth).toBeLessThanOrEqual(preview.clientWidth + 1);
  },
};
