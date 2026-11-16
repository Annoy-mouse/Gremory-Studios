<script lang="ts">
  import type { IntegrationState } from '@shared/engine.ts';
  let { state }: { state: IntegrationState } = $props();
  const LABEL: Record<IntegrationState, [string, string]> = {
    'not-configured': ['Not configured', ''],
    'configuration-required': ['Configuration required', 'warn'],
    connected: ['Connected', 'ok'],
    ready: ['Ready', 'ok'],
    running: ['Running', 'brand'],
    error: ['Error', 'danger'],
  };
</script>

<span class="badge {LABEL[state][1]}" data-testid="health-{state}">{LABEL[state][0]}</span>
