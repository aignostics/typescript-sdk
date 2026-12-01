import { describe, it, expect, beforeEach, vi, type Mock } from 'vitest';
import { http, HttpResponse } from 'msw';
import { isAxiosError, type AxiosError } from 'axios';
import { PlatformSDKHttp, type TokenProvider } from './platform-sdk.js';
import { APIError, AuthenticationError } from './errors.js';
import { mockResponses, setMockScenario, server } from './test-utils/http-mocks.js';
import { ItemState, ItemTerminationReason } from './generated/api.js';

describe('PlatformSDK', () => {
  let sdk: PlatformSDKHttp;
  let mockTokenProvider: Mock<TokenProvider>;

  beforeEach(() => {
    mockTokenProvider = vi.fn<TokenProvider>();
    sdk = new PlatformSDKHttp({
      tokenProvider: mockTokenProvider,
    });
  });

  it('should create an instance with default configuration', () => {
    expect(sdk).toBeInstanceOf(PlatformSDKHttp);
    const config = sdk.getConfig();
    expect(config.baseURL).toBe('https://api.aignostics.com');
    expect(config.timeout).toBe(10000);
  });

  it('should create an instance with custom configuration', () => {
    const customConfig = {
      baseURL: 'https://custom.api.com',
      timeout: 5000,
      tokenProvider: () => 'custom-token',
    };

    const customSDK = new PlatformSDKHttp(customConfig);
    const config = customSDK.getConfig();

    expect(config.baseURL).toBe('https://custom.api.com');
    expect(config.timeout).toBe(5000);
  });

  it('should return a version string', () => {
    const version = sdk.getVersion();
    expect(typeof version).toBe('string');
    expect(version).toMatch(/^\d+\.\d+\.\d+/);
  });

  it('should test connection successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.testConnection();
    expect(result).toBe(true);
  });

  it('should handle connection failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('validationError');

    await expect(sdk.testConnection()).rejects.toThrow('Connection test failed');
  });

  it('should handle no token correctly', async () => {
    // Mock token provider to return null (indicating no token available)
    mockTokenProvider.mockResolvedValue(null);

    await expect(sdk.testConnection()).rejects.toThrow(AuthenticationError);
    await expect(sdk.testConnection()).rejects.toThrow(
      'No access token available. Please provide a tokenProvider in the SDK configuration that returns a valid token.'
    );
  });

  it('should handle undefined token correctly', async () => {
    // Mock token provider to return undefined (indicating no token available)
    mockTokenProvider.mockResolvedValue(undefined as never);

    await expect(sdk.testConnection()).rejects.toThrow(AuthenticationError);
    await expect(sdk.testConnection()).rejects.toThrow(
      'No access token available. Please provide a tokenProvider in the SDK configuration that returns a valid token.'
    );
  });

  it('should list applications successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listApplications();
    expect(Array.isArray(result)).toBe(true);
  });

  it('should handle list applications failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('internalServerError');

    await expect(sdk.listApplications()).rejects.toThrow(
      'API request failed: Request failed with status code 500'
    );
  });

  it('should get application successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.getApplication('test-app-id');
    expect(result).toHaveProperty('application_id');
    expect(result).toHaveProperty('name');
    expect(result).toHaveProperty('description');
    expect(result).toHaveProperty('regulatory_classes');
    expect(result).toHaveProperty('versions');
    expect(Array.isArray(result.versions)).toBe(true);
  });

  it('should handle get application failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.getApplication('test-app-id')).rejects.toThrow('Resource not found: ');
  });

  it('should get application version details successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.getApplicationVersionDetails('test-app-id', 'v1.0.0');
    expect(result).toHaveProperty('version_number');
    expect(result).toHaveProperty('changelog');
    expect(result).toHaveProperty('input_artifacts');
    expect(result).toHaveProperty('output_artifacts');
    expect(result).toHaveProperty('released_at');
    expect(Array.isArray(result.input_artifacts)).toBe(true);
    expect(Array.isArray(result.output_artifacts)).toBe(true);
    expect(result.version_number).toBe('v1.0.0');
  });

  it('should handle get application version details failure for invalid application', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.getApplicationVersionDetails('invalid-app-id', 'v1.0.0')).rejects.toThrow(
      'Resource not found: '
    );
  });

  it('should handle get application version details failure for invalid version', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(
      sdk.getApplicationVersionDetails('test-app-id', 'invalid-version')
    ).rejects.toThrow('Resource not found: ');
  });

  it('should handle no token for get application version details', async () => {
    // Mock token provider to return null
    mockTokenProvider.mockResolvedValue(null);

    const errorMessage =
      'No access token available. Please provide a tokenProvider in the SDK configuration that returns a valid token.';

    await expect(sdk.getApplicationVersionDetails('test-app-id', 'v1.0.0')).rejects.toThrow(
      AuthenticationError
    );
    await expect(sdk.getApplicationVersionDetails('test-app-id', 'v1.0.0')).rejects.toThrow(
      errorMessage
    );
  });

  it('should list application runs successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listApplicationRuns();
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0]).toHaveProperty('run_id');
    expect(result[0]).toHaveProperty('state');
  });

  it('should list application runs with filters successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listApplicationRuns({
      applicationId: 'test-app-id',
      applicationVersion: 'v1.0.0',
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should handle list application runs failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.listApplicationRuns()).rejects.toThrow('Resource not found: ');
  });

  it('should get run successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.getRun('test-run-id');
    expect(result).toHaveProperty('run_id');
    expect(result).toHaveProperty('state');
    expect(result).toHaveProperty('version_number');
  });

  it('should handle get run failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.getRun('test-run-id')).rejects.toThrow('Resource not found: ');
  });

  it('should cancel application run successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    // Should not throw an error for successful cancellation
    await expect(sdk.cancelApplicationRun('test-run-id')).resolves.toBeUndefined();
  });

  it('should handle cancel application run failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.cancelApplicationRun('test-run-id')).rejects.toThrow('Resource not found: ');
  });

  it('should get a single run item successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.getRunItem('test-run-id', 'test-external-id');
    expect(result).toHaveProperty('item_id');
    expect(result).toHaveProperty('external_id');
  });

  it('should handle get run item failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.getRunItem('test-run-id', 'test-external-id')).rejects.toThrow(
      'Resource not found: '
    );
  });

  it('should update run custom metadata successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.updateRunMetadata('test-run-id', { note: 'Reviewed' });
    expect(result).toHaveProperty('custom_metadata_checksum');
  });

  it('should handle update run custom metadata failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.updateRunMetadata('test-run-id', { note: 'Reviewed' })).rejects.toThrow(
      'Resource not found: '
    );
  });

  it('should update run item custom metadata successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.updateRunItemMetadata('test-run-id', 'test-external-id', {
      reviewed: true,
    });
    expect(result).toHaveProperty('custom_metadata_checksum');
  });

  it('should handle update run item custom metadata failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(
      sdk.updateRunItemMetadata('test-run-id', 'test-external-id', { reviewed: true })
    ).rejects.toThrow('Resource not found: ');
  });

  it('should delete run results successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    await expect(sdk.deleteRunResults('test-run-id')).resolves.toBeUndefined();
  });

  it('should handle delete run results failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.deleteRunResults('test-run-id')).rejects.toThrow('Resource not found: ');
  });

  it('should list run results successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listRunResults('test-run-id');
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    expect(result[0]).toHaveProperty('item_id');
    expect(result[0]).toHaveProperty('state');
    expect(result[0]).toHaveProperty('external_id');
  });

  it('should list run results failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    await expect(sdk.listRunResults('test-run-id')).rejects.toThrow('Resource not found: ');
  });

  it('should list run results with pagination options', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listRunResults('test-run-id', {
      page: 1,
      pageSize: 10,
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should list run results with sorting options', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listRunResults('test-run-id', {
      sort: ['external_id', '-state'],
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should list run results with filtering options', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listRunResults('test-run-id', {
      externalIdIn: ['item-1', 'item-2'],
      state: 'COMPLETED' as ItemState,
      terminationReason: 'SUCCEEDED' as ItemTerminationReason,
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should list run results with all options combined', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listRunResults('test-run-id', {
      page: 2,
      pageSize: 25,
      sort: ['external_id'],
      externalIdIn: ['item-1', 'item-2', 'item-3'],
      state: 'COMPLETED' as ItemState,
      terminationReason: 'SUCCEEDED' as ItemTerminationReason,
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should list application runs with pagination options', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listApplicationRuns({
      page: 1,
      pageSize: 20,
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should list application runs with sorting options', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listApplicationRuns({
      sort: ['created_at', '-run_id'],
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should list application runs with custom metadata filter', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listApplicationRuns({
      customMetadata: '{"project":"test-project"}',
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should list application runs with all options combined', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const result = await sdk.listApplicationRuns({
      applicationId: 'test-app-id',
      applicationVersion: 'v1.0.0',
      page: 1,
      pageSize: 50,
      customMetadata: '{"key":"value"}',
      sort: ['created_at', '-run_id'],
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it('should create application run successfully', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with successful response
    setMockScenario('success');

    const runRequest = {
      application_id: 'test-app:v1.0.0',
      version_number: 'v1.0.0',
      items: [
        {
          external_id: 'test-item-1',
          input_artifacts: [
            {
              name: 'input_slide',
              download_url: 'https://example.com/file.tiff',
              metadata: {
                checksum_base64_crc32c: 'abc123==',
                mime_type: 'image/tiff',
                height: 1000,
                width: 1000,
                mpp: 0.25,
              },
            },
          ],
        },
      ],
    };

    const result = await sdk.createApplicationRun(runRequest);
    expect(result).toBeDefined();
    expect(typeof result.run_id).toBe('string');
  });

  it('should handle create application run failure', async () => {
    // Mock token provider to return a valid token
    mockTokenProvider.mockResolvedValue('mocked-token');

    // Use mock server with error response
    setMockScenario('notFoundError');

    const runRequest = {
      application_id: 'test-app',
      version_number: 'v1.0.0',
      items: [
        {
          external_id: 'test-item-1',
          input_artifacts: [
            {
              name: 'input_slide',
              download_url: 'https://example.com/file.tiff',
              metadata: {
                checksum_base64_crc32c: 'abc123==',
                mime_type: 'image/tiff',
              },
            },
          ],
        },
      ],
    };

    await expect(sdk.createApplicationRun(runRequest)).rejects.toThrow('Resource not found: ');
  });

  it('should handle no token for new methods', async () => {
    // Mock token provider to return null
    mockTokenProvider.mockResolvedValue(null);

    const errorMessage =
      'No access token available. Please provide a tokenProvider in the SDK configuration that returns a valid token.';

    await expect(sdk.listApplicationRuns()).rejects.toThrow(AuthenticationError);
    await expect(sdk.listApplicationRuns()).rejects.toThrow(errorMessage);

    await expect(
      sdk.createApplicationRun({
        application_id: 'test-app',
        version_number: 'v1.0.0',
        items: [],
      })
    ).rejects.toThrow(AuthenticationError);
    await expect(
      sdk.createApplicationRun({
        application_id: 'test-app',
        version_number: 'v1.0.0',
        items: [],
      })
    ).rejects.toThrow(errorMessage);
    await expect(sdk.getRun('test-run-id')).rejects.toThrow(AuthenticationError);
    await expect(sdk.getRun('test-run-id')).rejects.toThrow(errorMessage);
    await expect(sdk.cancelApplicationRun('test-run-id')).rejects.toThrow(AuthenticationError);
    await expect(sdk.cancelApplicationRun('test-run-id')).rejects.toThrow(errorMessage);
    await expect(sdk.listRunResults('test-run-id')).rejects.toThrow(AuthenticationError);
    await expect(sdk.listRunResults('test-run-id')).rejects.toThrow(errorMessage);
  });

  it('should download artifact successfully', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');
    setMockScenario('success');

    const result = await sdk.downloadArtifact('test-run-id', 'test-artifact-id');
    expect(result).toBeDefined();
    expect(result.byteLength).toBe(8);
  });

  it('should handle download artifact failure', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');
    setMockScenario('notFoundError');

    await expect(sdk.downloadArtifact('test-run-id', 'test-artifact-id')).rejects.toThrow(
      'Resource not found: '
    );
  });

  it('should handle no token for download artifact', async () => {
    mockTokenProvider.mockResolvedValue(null);

    await expect(sdk.downloadArtifact('test-run-id', 'test-artifact-id')).rejects.toThrow(
      AuthenticationError
    );
  });

  it('should retry on transient 500 error and succeed on second attempt', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');

    let callCount = 0;
    server.use(
      http.get('*/v1/runs/:runId/artifacts/:artifactId/file', () => {
        callCount++;
        if (callCount === 1) {
          return HttpResponse.json({}, { status: 500 });
        }
        return new HttpResponse(new ArrayBuffer(8), {
          status: 200,
          headers: { 'Content-Type': 'application/octet-stream' },
        });
      })
    );

    const result = await sdk.downloadArtifact('test-run-id', 'test-artifact-id');
    expect(result.byteLength).toBe(8);
    expect(callCount).toBe(2);
  }, 10_000);

  it('should not retry on 404 and make exactly one request', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');

    let callCount = 0;
    server.use(
      http.get('*/v1/runs/:runId/artifacts/:artifactId/file', () => {
        callCount++;
        return HttpResponse.json({}, { status: 404 });
      })
    );

    await expect(sdk.downloadArtifact('test-run-id', 'test-artifact-id')).rejects.toThrow(
      'Resource not found:'
    );
    expect(callCount).toBe(1);
  });

  it('should download artifact as a stream successfully', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');
    setMockScenario('success');

    const stream = await sdk.downloadArtifactStream('test-run-id', 'test-artifact-id');
    expect(stream).toBeDefined();
    expect(typeof stream.pipe).toBe('function');
    expect(typeof stream[Symbol.asyncIterator]).toBe('function');

    const chunks: Buffer[] = [];
    for await (const chunk of stream as AsyncIterable<Buffer>) {
      chunks.push(Buffer.from(chunk));
    }
    const buffer = Buffer.concat(chunks);
    expect(buffer.length).toBe(8);
  });

  it('should not retry on 404 and make exactly one request for stream download', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');

    let callCount = 0;
    server.use(
      http.get('*/v1/runs/:runId/artifacts/:artifactId/file', () => {
        callCount++;
        return HttpResponse.json({}, { status: 404 });
      })
    );

    await expect(sdk.downloadArtifactStream('test-run-id', 'test-artifact-id')).rejects.toThrow(
      'Resource not found:'
    );
    expect(callCount).toBe(1);
  });

  it('should handle no token for stream download artifact', async () => {
    mockTokenProvider.mockResolvedValue(null);

    await expect(sdk.downloadArtifactStream('test-run-id', 'test-artifact-id')).rejects.toThrow(
      AuthenticationError
    );
  });

  it('should retry on transient 500 error and succeed on second attempt for stream download', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');

    let callCount = 0;
    server.use(
      http.get('*/v1/runs/:runId/artifacts/:artifactId/file', () => {
        callCount++;
        if (callCount === 1) {
          return HttpResponse.json({}, { status: 500 });
        }
        return new HttpResponse(new ArrayBuffer(8), {
          status: 200,
          headers: { 'Content-Type': 'application/octet-stream' },
        });
      })
    );

    const stream = await sdk.downloadArtifactStream('test-run-id', 'test-artifact-id');
    const chunks: Buffer[] = [];
    for await (const chunk of stream as AsyncIterable<Buffer>) {
      chunks.push(Buffer.from(chunk));
    }
    const buffer = Buffer.concat(chunks);
    expect(buffer.length).toBe(8);
    expect(callCount).toBe(2);
  }, 10_000);

  it('should throw APIError with 422 status when validation error occurs', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');
    setMockScenario('validationError');

    await expect(sdk.listApplications()).rejects.toThrow(APIError);
    await expect(sdk.listApplications()).rejects.toThrow('Validation error:');
  });

  it('should throw APIError with 403 status when access is forbidden', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');

    server.use(
      http.get('*/v1/applications', () => {
        return HttpResponse.json({ detail: 'Forbidden' }, { status: 403 });
      })
    );

    await expect(sdk.listApplications()).rejects.toThrow(APIError);
    await expect(sdk.listApplications()).rejects.toThrow('Access forbidden:');
  });

  it('should throw APIError with 410 status when resource is gone', async () => {
    mockTokenProvider.mockResolvedValue('mocked-token');

    server.use(
      http.get('*/v1/runs/:runId', () => {
        return HttpResponse.json({ detail: 'Gone' }, { status: 410 });
      })
    );

    await expect(sdk.getRun('test-run-id')).rejects.toThrow(APIError);
    await expect(sdk.getRun('test-run-id')).rejects.toThrow('Resource gone:');
  });

  it('should redact the Authorization header from the original axios error', async () => {
    const secretToken = 'secret-token';
    mockTokenProvider.mockResolvedValue(secretToken);
    setMockScenario('internalServerError');

    let caught: APIError;
    try {
      await sdk.listApplications();
    } catch (error) {
      caught = error as APIError;
    }

    expect(caught!).toBeInstanceOf(APIError);
    const originalError = caught!.originalError as AxiosError;
    expect(isAxiosError(originalError)).toBe(true);

    const headers = originalError.config!.headers;
    expect(headers.Authorization).toBe('Bearer [redacted]');
  });

  describe('share token on run reads', () => {
    const runReads: {
      method: string;
      path: string;
      read: (options?: { shareToken?: string }) => Promise<unknown>;
    }[] = [
      {
        method: 'getRun',
        path: '*/v1/runs/:runId',
        read: options => sdk.getRun('test-run-id', options),
      },
      {
        method: 'listRunResults',
        path: '*/v1/runs/:runId/items',
        read: options => sdk.listRunResults('test-run-id', options),
      },
      {
        method: 'getRunItem',
        path: '*/v1/runs/:runId/items/:externalId',
        read: options => sdk.getRunItem('test-run-id', 'ext-1', options),
      },
      {
        method: 'downloadArtifact',
        path: '*/v1/runs/:runId/artifacts/:artifactId/file',
        read: options => sdk.downloadArtifact('test-run-id', 'test-artifact-id', options),
      },
      {
        method: 'downloadArtifactStream',
        path: '*/v1/runs/:runId/artifacts/:artifactId/file',
        read: options => sdk.downloadArtifactStream('test-run-id', 'test-artifact-id', options),
      },
    ];

    const captureRequestUrls = (path: string): URL[] => {
      const urls: URL[] = [];
      server.use(
        http.get(path, ({ request }) => {
          urls.push(new URL(request.url));
        })
      );
      return urls;
    };

    beforeEach(() => {
      mockTokenProvider.mockResolvedValue('mocked-token');
      setMockScenario('success');
    });

    it.each(runReads)('$method sends the share token as share_token', async ({ path, read }) => {
      const urls = captureRequestUrls(path);

      await read({ shareToken: 'share-token-value' });

      expect(urls).toHaveLength(1);
      expect(urls[0]?.searchParams.get('share_token')).toBe('share-token-value');
    });

    it.each(runReads)('$method sends no share_token without the option', async ({ path, read }) => {
      const urls = captureRequestUrls(path);

      await read();

      expect(urls).toHaveLength(1);
      expect(urls[0]?.searchParams.has('share_token')).toBe(false);
    });
  });

  describe('grants', () => {
    beforeEach(() => {
      mockTokenProvider.mockResolvedValue('mocked-token');
    });

    it('should create a grant successfully', async () => {
      setMockScenario('success');

      const result = await sdk.createGrant({
        resource_type: 'run',
        resource_id: 'run-123',
        subject_type: 'user',
        subject_email: 'colleague@example.com',
        relation: 'viewer',
      });

      expect(result).toHaveProperty('grant_id');
    });

    it('should handle create grant failure', async () => {
      setMockScenario('validationError');

      await expect(
        sdk.createGrant({
          resource_type: 'run',
          resource_id: 'run-123',
          subject_type: 'user',
          relation: 'viewer',
        })
      ).rejects.toThrow(APIError);
    });

    it('should list grants successfully', async () => {
      setMockScenario('success');

      const result = await sdk.listGrants({ resourceType: 'run', resourceId: 'run-123' });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should handle list grants failure', async () => {
      setMockScenario('internalServerError');

      await expect(sdk.listGrants()).rejects.toThrow(APIError);
    });

    it('should get a grant successfully', async () => {
      setMockScenario('success');

      const result = await sdk.getGrant('grant-123');

      expect(result).toHaveProperty('grant_id');
    });

    it('should handle get grant failure', async () => {
      setMockScenario('notFoundError');

      await expect(sdk.getGrant('grant-123')).rejects.toThrow(APIError);
    });

    it('should revoke a grant successfully', async () => {
      setMockScenario('success');

      const result = await sdk.revokeGrant('grant-123');

      expect(result).toHaveProperty('grant_id');
    });

    it('should handle revoke grant failure', async () => {
      setMockScenario('notFoundError');

      await expect(sdk.revokeGrant('grant-123')).rejects.toThrow(APIError);
    });
  });

  describe('share tokens', () => {
    beforeEach(() => {
      mockTokenProvider.mockResolvedValue('mocked-token');
    });

    it('should create a share token successfully', async () => {
      setMockScenario('success');

      const result = await sdk.createShareToken({ expires_at: null });

      expect(result).toHaveProperty('share_token');
    });

    it('should handle create share token failure', async () => {
      setMockScenario('validationError');

      await expect(sdk.createShareToken({})).rejects.toThrow(APIError);
    });

    it('should list share tokens successfully', async () => {
      setMockScenario('success');

      const result = await sdk.listShareTokens({ runId: 'run-123' });

      expect(Array.isArray(result)).toBe(true);
    });

    it('should handle list share tokens failure', async () => {
      setMockScenario('internalServerError');

      await expect(sdk.listShareTokens()).rejects.toThrow(APIError);
    });

    it('should get a share token successfully', async () => {
      setMockScenario('success');

      const result = await sdk.getShareToken('share-token-123');

      expect(result).toHaveProperty('share_token_id');
    });

    it('should handle get share token failure', async () => {
      setMockScenario('notFoundError');

      await expect(sdk.getShareToken('share-token-123')).rejects.toThrow(APIError);
    });

    it('should revoke a share token successfully', async () => {
      setMockScenario('success');

      const result = await sdk.revokeShareToken('share-token-123');

      expect(result).toHaveProperty('share_token_id');
    });

    it('should handle revoke share token failure', async () => {
      setMockScenario('notFoundError');

      await expect(sdk.revokeShareToken('share-token-123')).rejects.toThrow(APIError);
    });
  });

  describe('my policies', () => {
    const captureRequestUrls = (): URL[] => {
      const urls: URL[] = [];
      server.use(
        http.get('*/v1/me/policies', ({ request }) => {
          urls.push(new URL(request.url));
        })
      );
      return urls;
    };

    beforeEach(() => {
      mockTokenProvider.mockResolvedValue('mocked-token');
    });

    it('should list the policies of the current user without options', async () => {
      setMockScenario('success');
      const urls = captureRequestUrls();

      const result = await sdk.listMyPolicies();

      expect(result).toEqual(mockResponses.mePoliciesSuccess);
      expect(urls).toHaveLength(1);
      expect(urls[0]?.searchParams.has('application_id')).toBe(false);
    });

    it('should send the application ID as application_id', async () => {
      setMockScenario('success');
      const urls = captureRequestUrls();

      await sdk.listMyPolicies({ applicationId: 'app-123' });

      expect(urls).toHaveLength(1);
      expect(urls[0]?.searchParams.get('application_id')).toBe('app-123');
    });

    it('should handle list my policies failure', async () => {
      setMockScenario('internalServerError');

      await expect(sdk.listMyPolicies()).rejects.toThrow(APIError);
    });
  });
});
