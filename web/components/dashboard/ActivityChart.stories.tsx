import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, within } from 'storybook/test';

import { ActivityChart } from './ActivityChart';

const trend = [
  { date: '2026-08-05', jobs: 1, submitted: 0 },
  { date: '2026-08-06', jobs: 12, submitted: 3 },
  { date: '2026-08-07', jobs: 0, submitted: 0 },
  { date: '2026-08-08', jobs: 4, submitted: 1 },
  { date: '2026-08-09', jobs: 8, submitted: 2 },
  { date: '2026-08-10', jobs: 1, submitted: 0 },
  { date: '2026-08-11', jobs: 2, submitted: 1 },
];

const meta = {
  title: 'Dashboard/Activity chart',
  component: ActivityChart,
  args: { days: 7 },
} satisfies Meta<typeof ActivityChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DailyActivity: Story = {
  args: { trend },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const list = canvas.getByRole('list', { name: 'Activité par jour' });
    const items = within(list).getAllByRole('listitem');
    await expect(items).toHaveLength(7);
    await expect(items[2]).toHaveTextContent('Offres détectées : 0 / Candidatures envoyées : 0');
    const firstBar = items[0].querySelector<HTMLElement>('[aria-hidden="true"] > span');
    await expect(parseFloat(firstBar?.style.getPropertyValue('--bar-size') ?? '')).toBeCloseTo(100 / 12);
  },
};

export const RecordedZeros: Story = {
  args: { trend: trend.map(day => ({ ...day, jobs: 0, submitted: 0 })) },
};

export const NoData: Story = {
  args: { trend: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('Aucune donnée d’activité disponible');
    await expect(canvas.queryByRole('list')).not.toBeInTheDocument();
  },
};
