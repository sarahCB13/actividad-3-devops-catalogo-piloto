export function createHttpMetrics() {
  let completedRequests = 0;

  return {
    recordRequest() {
      completedRequests += 1;
    },
    render() {
      return [
        '# HELP catalogo_http_requests_total Completed catalog HTTP requests, excluding health and metrics.',
        '# TYPE catalogo_http_requests_total counter',
        'catalogo_http_requests_total ' + completedRequests,
        ''
      ].join('\n');
    }
  };
}
