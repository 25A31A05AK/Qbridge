import { describe, expect, it } from 'vitest';
import { APP_NAV_ROUTES, ROUTES } from './routes';

describe('Phase 0 route registry', () => {
  it('defines all expected primary navigation routes', () => {
    const labels = APP_NAV_ROUTES.map((item) => item.label);
    expect(labels).toEqual(['Home', 'Courses', 'Lab', 'Challenges', 'Progress', 'About']);
  });

  it('includes core application routes', () => {
    expect(ROUTES.home).toBe('/');
    expect(ROUTES.lab).toBe('/lab');
    expect(ROUTES.courses).toBe('/courses');
    expect(ROUTES.challenges).toBe('/challenges');
    expect(ROUTES.progress).toBe('/progress');
  });
});
