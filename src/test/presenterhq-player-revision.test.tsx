import { createElement } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const player = vi.hoisted(() => vi.fn(() => null));
vi.mock('@/components/presentation/presentation-player', () => ({ PresentationPlayer: player }));
vi.mock('@tanstack/react-query', () => ({ useSuspenseQuery: () => ({ data: { id: 'presentation-test', revisionId: 'resolved-current-revision', document: { chapters: [] } } }) }));
vi.mock('@/lib/presenterhq/studio-queries', () => ({ privatePlayerQuery: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: { component: () => unknown }) => ({ options, useParams: () => ({ presentationId: 'presentation-test' }), useSearch: () => ({}) }),
  useNavigate: () => vi.fn(),
}));
import { Route } from '@/routes/_authenticated/view.$presentationId';

describe('Current private publication responses', () => {
  it('passes the resolved current revision to interactions without a historical query', () => {
    const Component = Route.options.component;
    if (!Component) throw new Error('Player route has no component');
    render(createElement(Component));
    expect(player).toHaveBeenCalledWith(expect.objectContaining({ id: 'presentation-test', revisionId: 'resolved-current-revision' }), undefined);
  });
});