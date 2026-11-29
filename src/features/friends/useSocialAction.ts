import { ref } from 'vue'

export function useSocialAction() {
  const busy = ref(false)
  const error = ref('')
  const message = ref('')
  async function run(action: () => Promise<unknown>, success = '') {
    if (busy.value) return false
    busy.value = true
    error.value = ''
    message.value = ''
    try {
      await action()
      message.value = success
      return true
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : 'Your change could not be saved. Please try again.'
      return false
    } finally {
      busy.value = false
    }
  }
  return { busy, error, message, run }
}
