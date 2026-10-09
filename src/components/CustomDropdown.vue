<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { ChevronDown, Check, X } from 'lucide-vue-next';

const props = defineProps({
  modelValue: {
    type: [String, Number, Array],
    default: ''
  },
  options: {
    type: Array,
    default: () => []
  },
  placeholder: {
    type: String,
    default: 'Pilih opsi...'
  },
  label: {
    type: String,
    default: ''
  },
  multiple: {
    type: Boolean,
    default: false
  },
  itemNoun: {
    type: String,
    default: 'Item'
  },
  disabled: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['update:modelValue', 'change']);

const isOpen = ref(false);
const dropdownRef = ref(null);

const isSelected = (val) => {
  if (props.multiple) {
    return Array.isArray(props.modelValue) && props.modelValue.includes(val);
  }
  return props.modelValue === val;
};

const displayText = computed(() => {
  if (props.multiple) {
    const selectedArr = Array.isArray(props.modelValue) ? props.modelValue : [];
    if (selectedArr.length === 0) {
      return props.placeholder;
    }
    if (selectedArr.length === 1) {
      const match = props.options.find(o => o.value === selectedArr[0]);
      return match ? (match.symbol ? `${match.symbol} ${match.label}` : match.label) : selectedArr[0];
    }
    return `${selectedArr.length} ${props.itemNoun} Dipilih`;
  } else {
    const match = props.options.find(o => o.value === props.modelValue);
    if (match) {
      return match.symbol ? `${match.symbol} ${match.label}` : match.label;
    }
    return props.placeholder;
  }
});

const selectedCount = computed(() => {
  if (props.multiple && Array.isArray(props.modelValue)) {
    return props.modelValue.length;
  }
  return 0;
});

const toggleOpen = () => {
  if (props.disabled) return;
  isOpen.value = !isOpen.value;
};

const handleSelect = (option) => {
  if (props.multiple) {
    const current = Array.isArray(props.modelValue) ? [...props.modelValue] : [];
    const idx = current.indexOf(option.value);
    if (idx > -1) {
      current.splice(idx, 1);
    } else {
      current.push(option.value);
    }
    emit('update:modelValue', current);
    emit('change', current);
  } else {
    emit('update:modelValue', option.value);
    emit('change', option.value);
    isOpen.value = false;
  }
};

const selectAll = () => {
  if (!props.multiple) return;
  const allValues = props.options.map(o => o.value);
  emit('update:modelValue', allValues);
  emit('change', allValues);
};

const clearAll = () => {
  if (!props.multiple) return;
  emit('update:modelValue', []);
  emit('change', []);
};

const handleDocumentClick = (e) => {
  if (dropdownRef.value && !dropdownRef.value.contains(e.target)) {
    isOpen.value = false;
  }
};

const handleKeydown = (e) => {
  if (e.key === 'Escape' && isOpen.value) {
    isOpen.value = false;
  }
};

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentClick);
  document.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  document.removeEventListener('pointerdown', handleDocumentClick);
  document.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
  <div 
    ref="dropdownRef" 
    class="relative select-none w-full"
    :class="isOpen ? 'z-30' : 'z-0'"
  >
    <!-- Optional Label -->
    <label 
      v-if="label" 
      class="block text-[11px] font-semibold text-[#FFFFFF] mb-1.5"
    >
      {{ label }}
    </label>

    <!-- Trigger Button -->
    <button
      type="button"
      @click="toggleOpen"
      :disabled="disabled"
      class="w-full bg-[#000000] border rounded-md px-3 py-2 text-xs text-left text-white flex items-center justify-between gap-2 transition-all cursor-pointer focus:outline-none"
      :class="[
        isOpen 
          ? 'border-[#E9543B] ring-1 ring-[#E9543B]/30' 
          : 'border-[#262626] hover:border-[#404040]',
        disabled ? 'opacity-50 cursor-not-allowed' : ''
      ]"
      :aria-expanded="isOpen"
    >
      <div class="flex items-center gap-2 min-w-0 overflow-hidden">
        <span 
          class="truncate font-medium text-xs"
          :class="(!multiple && modelValue === 'default') || (multiple && selectedCount === 0) ? 'text-[#CCCCCC]' : 'text-white'"
        >
          {{ displayText }}
        </span>

        <!-- Badge for Multi-select count -->
        <span 
          v-if="multiple && selectedCount > 1" 
          class="flex-shrink-0 px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#E9543B] text-white rounded-full leading-none"
        >
          {{ selectedCount }}
        </span>
      </div>

      <ChevronDown 
        class="w-3.5 h-3.5 flex-shrink-0 transition-transform duration-200"
        :class="isOpen ? 'rotate-180 text-[#E9543B]' : 'text-[#888888]'"
      />
    </button>

    <!-- Dropdown Menu Popover -->
    <transition
      enter-active-class="transition duration-150 ease-out"
      enter-from-class="opacity-0 translate-y-1"
      enter-to-class="opacity-100 translate-y-0"
      leave-active-class="transition duration-100 ease-in"
      leave-from-class="opacity-100 translate-y-0"
      leave-to-class="opacity-0 translate-y-1"
    >
      <div
        v-if="isOpen"
        class="absolute left-0 right-0 z-50 mt-1 bg-[#111111] border border-[#262626] rounded-md shadow-2xl overflow-hidden py-1"
      >
        <!-- Header Controls for Multi-select -->
        <div 
          v-if="multiple" 
          class="px-3 py-2 border-b border-[#262626] flex items-center justify-between bg-[#0E0E0E]"
        >
          <span class="text-[10px] font-mono text-[#888888]">
            {{ selectedCount }} dari {{ options.length }} dipilih
          </span>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click.stop="selectAll"
              class="text-[10px] font-mono text-[#888888] hover:text-[#FFFFFF] transition-colors"
            >
              Semua
            </button>
            <span class="text-[#333333] text-[10px]">&bull;</span>
            <button
              type="button"
              @click.stop="clearAll"
              class="text-[10px] font-mono text-[#888888] hover:text-[#E9543B] transition-colors"
            >
              Reset
            </button>
          </div>
        </div>

        <!-- Options List -->
        <div class="max-h-60 overflow-y-auto divide-y divide-[#1A1A1A] custom-dropdown-scroll">
          <div
            v-for="option in options"
            :key="option.value"
            @click="handleSelect(option)"
            class="px-3 py-2 flex items-center justify-between gap-2.5 text-xs cursor-pointer transition-colors"
            :class="[
              isSelected(option.value)
                ? 'bg-[#181818] text-white' 
                : 'text-[#E5E5E5] hover:bg-[#1A1A1A]'
            ]"
            role="option"
            :aria-selected="isSelected(option.value)"
          >
            <!-- Left Side: Checkbox (Multi) or Text -->
            <div class="flex items-center gap-2.5 min-w-0">
              <!-- Custom Checkbox for Multi-select -->
              <div
                v-if="multiple"
                class="w-4 h-4 rounded border flex items-center justify-center transition-all flex-shrink-0"
                :class="[
                  isSelected(option.value)
                    ? 'border-[#E9543B] bg-[#E9543B] text-white'
                    : 'border-[#404040] bg-[#000000] text-transparent hover:border-[#666666]'
                ]"
              >
                <Check class="w-3 h-3 stroke-[3]" />
              </div>

              <!-- Option Symbol / Icon -->
              <span v-if="option.symbol" class="text-sm flex-shrink-0">
                {{ option.symbol }}
              </span>

              <!-- Label -->
              <span 
                class="truncate text-xs"
                :class="isSelected(option.value) ? 'font-medium text-white' : 'text-[#E5E5E5]'"
              >
                {{ option.label }}
              </span>
            </div>

            <!-- Right Side: Badge / Count / Checkmark -->
            <div class="flex items-center gap-1.5 flex-shrink-0 ml-2">
              <span 
                v-if="option.badge" 
                class="text-[10px] font-mono text-[#888888] bg-[#000000] border border-[#262626] px-1.5 py-0.5 rounded"
              >
                {{ option.badge }}
              </span>

              <span 
                v-else-if="option.count !== undefined" 
                class="text-[10px] font-mono text-[#888888] bg-[#000000] border border-[#262626] px-1.5 py-0.5 rounded"
              >
                {{ option.count }} Bagian
              </span>

              <!-- Single select checkmark -->
              <Check 
                v-if="!multiple && isSelected(option.value)" 
                class="w-3.5 h-3.5 text-[#E9543B]"
              />
            </div>
          </div>

          <!-- Empty list state -->
          <div 
            v-if="options.length === 0" 
            class="px-3 py-4 text-center text-xs text-[#888888]"
          >
            Tidak ada opsi tersedia
          </div>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.custom-dropdown-scroll::-webkit-scrollbar {
  width: 4px;
}
.custom-dropdown-scroll::-webkit-scrollbar-track {
  background: #0D0D0D;
}
.custom-dropdown-scroll::-webkit-scrollbar-thumb {
  background: #262626;
  border-radius: 2px;
}
.custom-dropdown-scroll::-webkit-scrollbar-thumb:hover {
  background: #404040;
}
</style>
