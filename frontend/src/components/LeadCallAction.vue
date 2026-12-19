<template>
  <Button
    iconLeft="lucide-phone"
    :label="__('Call')"
    :disabled="!telephone"
    :title="telephone ? __('Open in your calling app') : __('Add a phone number to call')"
    @click="dial"
  />
</template>

<script setup>
import { computed } from 'vue'
import { Button } from 'frappe-ui'
import { leadTelephone } from '@/composables/leadCalling'

const props = defineProps({ doc: { type: Object, required: true } })
const telephone = computed(() => leadTelephone(props.doc))
function dial() {
  if (telephone.value) window.location.href = telephone.value
}
</script>
