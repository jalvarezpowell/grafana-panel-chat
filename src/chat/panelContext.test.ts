import {
  FieldType,
  LoadingState,
  type PluginExtensionPanelContext,
  createDataFrame,
  dateTime,
  type DataFrame,
} from '@grafana/data';
import {
  MAX_CONTEXT_CHARS,
  MAX_FRAMES,
  MAX_SAMPLE_ROWS,
  numericStats,
  sampleIndexes,
  serializeSummary,
  summarizePanel,
} from './panelContext';

const mockGetVariables = jest.fn();
const mockGetInstanceSettings = jest.fn();
const mockReplace = jest.fn();

jest.mock('@grafana/runtime', () => ({
  getTemplateSrv: () => ({ getVariables: mockGetVariables, replace: mockReplace }),
  getDataSourceSrv: () => ({ getInstanceSettings: mockGetInstanceSettings }),
}));

const START = Date.UTC(2026, 0, 1);

function series(length: number, name = 'cpu'): DataFrame {
  return createDataFrame({
    refId: 'A',
    fields: [
      { name: 'time', type: FieldType.time, values: Array.from({ length }, (_, i) => START + i * 60_000) },
      { name, type: FieldType.number, labels: { host: name }, values: Array.from({ length }, (_, i) => i) },
    ],
  });
}

function panel(frames: DataFrame[], extra: Partial<PluginExtensionPanelContext> = {}): PluginExtensionPanelContext {
  const timeRange = {
    from: dateTime(START),
    to: dateTime(START + 3_600_000),
    raw: { from: 'now-1h', to: 'now' },
  };
  return {
    id: 1,
    pluginId: 'timeseries',
    title: 'CPU',
    timeRange: timeRange.raw,
    timeZone: 'utc',
    dashboard: { uid: 'd', title: 'Servers', tags: [] },
    targets: [{ refId: 'A', datasource: { uid: '${ds}', type: 'prometheus' } }],
    data: { state: LoadingState.Done, series: frames, timeRange },
    ...extra,
  };
}

beforeEach(() => {
  mockGetVariables.mockReturnValue([]);
  mockReplace.mockImplementation((text: string) => text);
  mockGetInstanceSettings.mockReturnValue({ name: 'Prometheus prod', type: 'prometheus' });
});

describe('numericStats', () => {
  it('ignores null and non-finite values, and locates the extremes in time', () => {
    const frame = createDataFrame({
      fields: [
        { name: 'time', type: FieldType.time, values: [0, 1000, 2000, 3000, 4000] },
        { name: 'v', type: FieldType.number, values: [null, 5, NaN, -3, 4] },
      ],
    });
    expect(numericStats(frame.fields[1], frame.fields[0])).toEqual({
      values: 3,
      nulls: 2,
      min: -3,
      minAt: '1970-01-01T00:00:03.000Z',
      max: 5,
      maxAt: '1970-01-01T00:00:01.000Z',
      mean: 2,
      sum: 6,
      first: 5,
      last: 4,
    });
  });

  it('returns no statistics when there are no values', () => {
    const frame = createDataFrame({ fields: [{ name: 'v', type: FieldType.number, values: [null, null] }] });
    expect(numericStats(frame.fields[0])).toBeUndefined();
  });
});

describe('sampleIndexes', () => {
  it('includes the first and last row without duplicates', () => {
    const indexes = sampleIndexes(1000, 40);
    expect(indexes).toHaveLength(40);
    expect(new Set(indexes).size).toBe(40);
    expect(indexes[0]).toBe(0);
    expect(indexes.at(-1)).toBe(999);
  });

  it('returns everything when it fits, and nothing when the maximum is zero', () => {
    expect(sampleIndexes(3, 40)).toEqual([0, 1, 2]);
    expect(sampleIndexes(3, 0)).toEqual([]);
  });
});

describe('summarizePanel', () => {
  it('resolves the variables of the title, with the values of a repeated panel', () => {
    mockReplace.mockReturnValue('CPU of web-02');
    const scopedVars = { server: { text: 'web-02', value: 'web-02' } };
    expect(summarizePanel(panel([], { title: 'CPU of ${server}', scopedVars })).panel.title).toBe('CPU of web-02');
    expect(mockReplace).toHaveBeenCalledWith('CPU of ${server}', scopedVars, 'text');
  });

  it('computes statistics over every row even when the sample is partial', () => {
    const [frame] = summarizePanel(panel([series(1000)])).data;
    expect(frame.rows).toBe(1000);
    expect(frame.partialSample).toBe(true);
    expect(frame.sample).toHaveLength(MAX_SAMPLE_ROWS);
    expect(frame.fields[1].stats).toMatchObject({ values: 1000, max: 999, mean: 499.5 });
  });

  it('resolves the data source even when it comes from a variable', () => {
    const summary = summarizePanel(panel([series(2)]));
    expect(mockGetInstanceSettings).toHaveBeenCalledWith({ uid: '${ds}', type: 'prometheus' }, undefined);
    expect(summary.dataSources).toEqual([{ name: 'Prometheus prod', type: 'prometheus', queries: ['A'] }]);
  });

  it("uses the panel's own value in repeated panels", () => {
    mockGetVariables.mockReturnValue([
      { name: 'host', type: 'query', current: { value: ['a', 'b'] } },
      { name: 'env', type: 'custom', current: { value: 'prod' } },
    ]);
    const summary = summarizePanel(panel([], { scopedVars: { host: { value: 'b', text: 'b' } } }));
    expect(summary.variables.map(({ name, value }) => [name, value])).toEqual([
      ['env', 'prod'],
      ['host', 'b'],
    ]);
  });

  it('does not modify the context, which Grafana passes as read-only', () => {
    const frame = series(2);
    frame.fields.forEach(Object.freeze);
    expect(() => summarizePanel(panel([frame]))).not.toThrow();
  });

  it('includes query errors', () => {
    const context = panel([]);
    context.data = { ...context.data!, state: LoadingState.Error, errors: [{ message: 'timeout' }] };
    expect(summarizePanel(context).errors).toEqual(['timeout']);
  });

  it('works for panels without queries or data', () => {
    const summary = summarizePanel(panel([], { targets: undefined, data: undefined }));
    expect(summary).toMatchObject({ dataState: 'no data', data: [], dataSources: [] });
    expect(summary.timeRange.from).toBe('now-1h');
  });

  it('reports omitted series and respects the size limit', () => {
    const frames = Array.from({ length: 200 }, (_, i) => series(500, `server-${i}-${'x'.repeat(400)}`));
    const summary = summarizePanel(panel(frames));
    expect(summary.totalSeries).toBe(200);
    expect(summary.omittedSeries).toBeGreaterThanOrEqual(200 - MAX_FRAMES);
    expect(summary.contextTrimmed).toBe(true);
    expect(serializeSummary(summary).length).toBeLessThanOrEqual(MAX_CONTEXT_CHARS);
  });
});
