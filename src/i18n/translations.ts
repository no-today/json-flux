import type { DataSummary, PresetType } from '../types/pipeline';

export type Locale = 'en' | 'zh';

export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_STORAGE_KEY = 'jsonflux:locale:v1';
export const LEGACY_LOCALE_STORAGE_KEYS = ['jsonlane:locale:v1', 'jsonpipe:locale:v1'];

export function normalizeLocale(raw: unknown): Locale {
  if (raw === 'zh' || raw === 'zh-CN' || raw === 'zh-Hans') {
    return 'zh';
  }
  return DEFAULT_LOCALE;
}

export interface TranslationDictionary {
  docTitle: string;
  docDescription: string;
  localBadge: string;
  workspaceAria: string;
  navAria: string;
  sourceShort: string;
  sourceData: string;
  untitledStep: string;
  sharePipeline: string;
  sharePipelineTitle: string;
  exportEs6Code: string;
  exportData: string;
  downloadFinalJson: string;
  downloadFinalCsv: string;
  resetDemo: string;
  resetDemoTitle: string;
  languageSwitchAria: string;
  viewTree: string;
  viewRawJson: string;
  viewTable: string;
  format: string;
  minify: string;
  import: string;
  formatTitle: string;
  minifyTitle: string;
  importTitle: string;
  collapseColumn: string;
  expandSource: string;
  sourcePlaceholder: string;
  sourceSyntaxTitle: string;
  sourceSyntaxDesc: string;
  openRawEditor: string;
  stepNamePlaceholder: string;
  enabledOn: string;
  enabledBypass: string;
  disableStepTitle: string;
  enableStepTitle: string;
  deleteStepTitle: string;
  running: string;
  blocked: string;
  error: string;
  passThrough: string;
  statusBypassed: string;
  statusWorkerTimeout: string;
  statusUpdating: string;
  statusWorkerReady: string;
  availableFields: string;
  resizeHandleTitle: string;
  copy: string;
  copied: string;
  copyJsonTitle: string;
  downloadJsonTitle: string;
  upstreamErrorTitle: string;
  executionErrorTitle: string;
  hoverNodeHint: string;
  expandAll: string;
  collapseAll: string;
  extract: string;
  path: string;
  noOutputPrefix: string;
  noOutputSuffix: string;
  emptyCollection: string;
  scalarOutput: string;
  addStepButton: string;
  addStepTitle: string;
  addStepHeading: string;
  presets: Record<PresetType, { label: string; description: string }>;
  exportModalTitle: string;
  closeModalAria: string;
  downloadJs: string;
  copyEs6Code: string;
  copiedToClipboard: string;
  toastShareCopied: string;
  toastShareFailed: string;
  toastFixBeforeJson: string;
  toastDownloadedJson: string;
  toastFixBeforeCsv: string;
  toastCannotExportCsv: string;
  toastDownloadedCsv: string;
  toastResetDemo: string;
  fullscreen: string;
  exitFullscreen: string;
  nodeActions: string;
  copyPath: string;
  copyValue: string;
  extractStep: string;
  undo: string;
  toastUndone: string;
  jsLabel: string;
  jsonLabel: string;
  sourceOriginTitle: string;
  finalOutputTitle: string;
  switchToLight: string;
  switchToDark: string;
  plainModeTitle: string;
  showAll: string;
}

export const TRANSLATIONS: Record<Locale, TranslationDictionary> = {
  en: {
    docTitle: 'JSONFlux — Visual JSON Explorer & ES6 Transform Pipeline',
    docDescription:
      'Inspect JSON as a tree or table, click to extract nested paths, and chain local ES6 transform steps into exportable JS or CSV with JSONFlux. 100% offline.',
    localBadge: '100% Local · Zero Upload',
    workspaceAria: 'JSON transformation pipeline workspace',
    navAria: 'Pipeline steps navigation',
    sourceShort: 'Source',
    sourceData: 'Source',
    untitledStep: 'Step',
    sharePipeline: 'Share',
    sharePipelineTitle: 'Copy shareable pipeline link (steps only, excludes source JSON)',
    exportEs6Code: 'ES6',
    exportData: 'Export',
    downloadFinalJson: 'JSON',
    downloadFinalCsv: 'CSV',
    resetDemo: 'Reset',
    resetDemoTitle: 'Reset workspace to default demo',
    languageSwitchAria: 'Switch language',
    viewTree: 'Tree',
    viewRawJson: 'JSON',
    viewTable: 'Table',
    format: 'Format',
    minify: 'Minify',
    import: 'Import',
    formatTitle: 'Format JSON (2 spaces)',
    minifyTitle: 'Minify JSON',
    importTitle: 'Import .json file',
    collapseColumn: 'Collapse',
    expandSource: 'Expand Source',
    sourcePlaceholder: 'Paste JSON...',
    sourceSyntaxTitle: 'Invalid JSON',
    sourceSyntaxDesc: 'Switch to JSON editor to fix syntax.',
    openRawEditor: 'Edit JSON',
    stepNamePlaceholder: 'Name',
    enabledOn: 'On',
    enabledBypass: 'Off',
    disableStepTitle: 'Disable step (pass through)',
    enableStepTitle: 'Enable step',
    deleteStepTitle: 'Delete step',
    running: 'Run',
    blocked: 'Blocked',
    error: 'Err',
    passThrough: 'Skip',
    statusBypassed: 'Off',
    statusWorkerTimeout: '1.5s',
    statusUpdating: 'Sync',
    statusWorkerReady: 'JS',
    availableFields: 'Available fields (click to insert)',
    resizeHandleTitle: 'Drag to resize editor and output',
    copy: 'Copy',
    copied: 'Done',
    copyJsonTitle: 'Copy JSON',
    downloadJsonTitle: 'Download JSON',
    upstreamErrorTitle: 'Upstream Error',
    executionErrorTitle: 'Execution Error',
    hoverNodeHint: 'Hover node to extract or copy path',
    expandAll: 'Expand all',
    collapseAll: 'Collapse all',
    extract: 'Extract',
    path: 'Path',
    noOutputPrefix: 'No output. Add',
    noOutputSuffix: 'to return data.',
    emptyCollection: 'Empty (0)',
    scalarOutput: 'Scalar',
    addStepButton: 'Add Step',
    addStepTitle: 'Add step',
    addStepHeading: 'Add Step',
    presets: {
      extract: {
        label: 'Extract',
        description: 'Pull field or branch',
      },
      filter: {
        label: 'Filter',
        description: 'Match by condition',
      },
      map: {
        label: 'Map',
        description: 'Reshape each item',
      },
      reduce: {
        label: 'Reduce',
        description: 'Group or aggregate',
      },
      custom: {
        label: 'Custom',
        description: 'Blank ES6 script',
      },
    },
    exportModalTitle: 'ES6 Code',
    closeModalAria: 'Close modal',
    downloadJs: '.js',
    copyEs6Code: 'Copy',
    copiedToClipboard: 'Copied',
    toastShareCopied: 'Link copied (steps only)',
    toastShareFailed: 'Share link failed',
    toastFixBeforeJson: 'Fix errors before exporting JSON',
    toastDownloadedJson: 'Downloaded JSON',
    toastFixBeforeCsv: 'Fix errors before exporting CSV',
    toastCannotExportCsv: 'Cannot export as CSV',
    toastDownloadedCsv: 'Downloaded CSV',
    toastResetDemo: 'Demo reset',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit fullscreen (Esc)',
    nodeActions: 'Node actions',
    copyPath: 'Copy Path',
    copyValue: 'Copy Value',
    extractStep: 'Extract Step',
    undo: 'Undo',
    toastUndone: 'Undone',
    jsLabel: 'JS',
    jsonLabel: 'JSON',
    sourceOriginTitle: 'Source JSON (pipeline input)',
    finalOutputTitle: 'Final pipeline output (used when exporting JSON/CSV)',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    plainModeTitle: 'Large text — syntax highlighting paused to keep typing fast',
    showAll: 'All',
  },
  zh: {
    docTitle: 'JSONFlux — 可视化 JSON 提取与 ES6 管道转换工具',
    docDescription:
      '纯本地离线运行的可视化 JSON 预览、点选路径提取与多步 ES6 数据转换管道工具，一键导出原生 JS、JSON 与 CSV。',
    localBadge: '纯本地 · 零上传',
    workspaceAria: 'JSON 数据转换管道工作区',
    navAria: '流水线步骤导航',
    sourceShort: '源',
    sourceData: '源',
    untitledStep: '步骤',
    sharePipeline: '分享',
    sharePipelineTitle: '分享管道链接（仅含步骤，不含源数据）',
    exportEs6Code: '代码',
    exportData: '导出',
    downloadFinalJson: 'JSON',
    downloadFinalCsv: 'CSV',
    resetDemo: '重置',
    resetDemoTitle: '重置为默认示例',
    languageSwitchAria: '切换语言',
    viewTree: '树状',
    viewRawJson: '源码',
    viewTable: '表格',
    format: '美化',
    minify: '压缩',
    import: '导入',
    formatTitle: '美化 JSON',
    minifyTitle: '压缩 JSON',
    importTitle: '导入 .json',
    collapseColumn: '收起',
    expandSource: '展开源',
    sourcePlaceholder: '粘贴 JSON...',
    sourceSyntaxTitle: 'JSON 语法错误',
    sourceSyntaxDesc: '请切到源码视图修复。',
    openRawEditor: '去修复',
    stepNamePlaceholder: '名称',
    enabledOn: '启用',
    enabledBypass: '跳过',
    disableStepTitle: '禁用（透传上游数据）',
    enableStepTitle: '启用此步骤',
    deleteStepTitle: '删除',
    running: '运行',
    blocked: '阻塞',
    error: '报错',
    passThrough: '透传',
    statusBypassed: '跳过',
    statusWorkerTimeout: '1.5s',
    statusUpdating: '同步',
    statusWorkerReady: 'JS',
    availableFields: '可用字段（点击插入）',
    resizeHandleTitle: '拖拽调整高度',
    copy: '复制',
    copied: '已复',
    copyJsonTitle: '复制 JSON',
    downloadJsonTitle: '下载 JSON',
    upstreamErrorTitle: '上游报错',
    executionErrorTitle: '执行错误',
    hoverNodeHint: '悬停节点可提取或复制路径',
    expandAll: '展开',
    collapseAll: '收起',
    extract: '提取',
    path: '路径',
    noOutputPrefix: '无输出，请添加',
    noOutputSuffix: '返回数据。',
    emptyCollection: '空数据',
    scalarOutput: '单值',
    addStepButton: '添加',
    addStepTitle: '添加步骤',
    addStepHeading: '添加',
    presets: {
      extract: {
        label: '提取',
        description: '提取字段或分支',
      },
      filter: {
        label: '过滤',
        description: '按条件筛选数据',
      },
      map: {
        label: '映射',
        description: '重构每项字段',
      },
      reduce: {
        label: '聚合',
        description: '分组汇总统计',
      },
      custom: {
        label: '脚本',
        description: '自定义 ES6 代码',
      },
    },
    exportModalTitle: 'ES6 代码',
    closeModalAria: '关闭',
    downloadJs: '下载',
    copyEs6Code: '复制',
    copiedToClipboard: '完成',
    toastShareCopied: '链接已复制（不含源数据）',
    toastShareFailed: '生成链接失败',
    toastFixBeforeJson: '请先修复报错',
    toastDownloadedJson: '已下载 JSON',
    toastFixBeforeCsv: '请先修复报错',
    toastCannotExportCsv: '不支持导出 CSV',
    toastDownloadedCsv: '已下载 CSV',
    toastResetDemo: '已重置',
    fullscreen: '全屏',
    exitFullscreen: '退出全屏 (Esc)',
    nodeActions: '节点操作',
    copyPath: '路径',
    copyValue: '取值',
    extractStep: '提取',
    undo: '撤销',
    toastUndone: '已撤销',
    jsLabel: '脚本',
    jsonLabel: '输出',
    sourceOriginTitle: '数据源（管道输入起点）',
    finalOutputTitle: '最终输出（导出 JSON / CSV 时使用）',
    switchToLight: '切换浅色模式',
    switchToDark: '切换暗黑模式',
    plainModeTitle: '大文本模式：已自动关闭实时高亮以防卡顿',
    showAll: '全部',
  },
};

export function formatItemsCount(count: number, locale: Locale): string {
  if (locale === 'zh') return `${count} 项`;
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

export function formatKeysCount(count: number, locale: Locale): string {
  if (locale === 'zh') return `${count} 键`;
  return `${count} ${count === 1 ? 'key' : 'keys'}`;
}

export function formatExportModalDesc(count: number, locale: Locale): string {
  if (locale === 'zh') {
    return `合并 ${count} 个步骤为独立原生 JS 函数。`;
  }
  return `Combines ${count} enabled ${count === 1 ? 'step' : 'steps'} into a standalone JS module.`;
}

export function formatLoadedSharedToast(count: number, locale: Locale): string {
  if (locale === 'zh') {
    return `已加载 ${count} 步管道，请粘贴数据`;
  }
  return `Loaded ${count} ${count === 1 ? 'step' : 'steps'} — paste your JSON`;
}

export function formatInsertedStepToast(name: string, locale: Locale): string {
  if (locale === 'zh') return `已提取并新建「${name}」`;
  return `Extracted into "${name}"`;
}

export function formatAlreadyExtractedToast(
  stepNumber: number,
  stepName: string,
  locale: Locale
): string {
  if (locale === 'zh') return `已提取到第 ${stepNumber} 步「${stepName}」，已定位`;
  return `Already extracted in Step ${stepNumber} ("${stepName}")`;
}

export function formatDeletedStepToast(name: string, locale: Locale): string {
  if (locale === 'zh') return `已删除「${name}」`;
  return `Deleted "${name}"`;
}

export function formatImportInvalidJson(fileName: string, locale: Locale): string {
  if (locale === 'zh') return `"${fileName}" 不是有效的 JSON。`;
  return `"${fileName}" contains invalid JSON.`;
}

export function formatInsertFieldTitle(path: string, kind: string, locale: Locale): string {
  if (locale === 'zh') return `点击插入字段 "${path}"（${kind}）`;
  return `Click to insert "${path}" (${kind})`;
}

export function formatStepDataSourceHint(upstreamName: string, locale: Locale): string {
  if (locale === 'zh') return `变量 data 来自上游「${upstreamName}」，点击右侧字段快速插入`;
  return `Variable "data" comes from "${upstreamName}" — click any field to insert`;
}

export function formatExtractPathTitle(canonicalPath: string, locale: Locale): string {
  if (locale === 'zh') return `提取「${canonicalPath}」：在右侧新建转换步骤`;
  return `Extract "${canonicalPath}" into a new step on the right`;
}

export function formatAlreadyExtractedTitle(
  canonicalPath: string,
  stepNumber: number,
  locale: Locale
): string {
  if (locale === 'zh') return `「${canonicalPath}」已提取到第 ${stepNumber} 步（点击定位，不重复创建）`;
  return `"${canonicalPath}" is already extracted in Step ${stepNumber} (click to focus)`;
}

export function formatCopyPathTitle(path: string, locale: Locale): string {
  if (locale === 'zh') return `复制访问路径：${path}`;
  return `Copy path: ${path}`;
}

export function formatFlowDeltaTitle(
  inputSummary: DataSummary,
  outputSummary: DataSummary,
  upstreamName: string,
  locale: Locale
): string {
  const input = formatDataSummaryLabel(inputSummary, locale);
  const output = formatDataSummaryLabel(outputSummary, locale);
  if (locale === 'zh') return `输入自「${upstreamName}」(${input}) → 当前输出 (${output})`;
  return `Input from "${upstreamName}" (${inputSummary.label}) → Output (${outputSummary.label})`;
}

export function formatDataSummaryLabel(summary: DataSummary, locale: Locale): string {
  if (locale === 'en') return summary.shortLabel;
  switch (summary.kind) {
    case 'error':
      return '错';
    case 'null':
      return 'Null';
    case 'undefined':
      return '空';
    case 'array':
      return `表:${summary.count ?? 0}`;
    case 'object':
      return `键:${summary.count ?? 0}`;
    case 'string':
      return `文:${summary.count ?? 0}`;
    case 'number':
      return '数';
    case 'boolean':
      return '布';
    default:
      return summary.shortLabel;
  }
}

export function localizeSystemError(error: string | null, locale: Locale): string | null {
  if (!error || locale === 'en') return error;
  if (error === 'Blocked by an error in an earlier step.') {
    return '上游报错，已暂停执行。';
  }
  if (error === 'Source JSON is empty. Paste valid JSON or import a .json file.') {
    return '源 JSON 为空，请粘贴或导入。';
  }
  if (error.startsWith('Execution timed out (') && error.endsWith('Possible infinite loop')) {
    const match = error.match(/\((\d+ms)\)/);
    const ms = match?.[1] ?? '1500ms';
    return `执行超时（${ms}）— 可能存在死循环，已熔断。`;
  }
  return error;
}

export const DEMO_STEP_TITLES: Record<string, { en: string; zh: string }> = {
  'step-extract-orders': {
    en: 'Extract Orders',
    zh: '提取订单',
  },
  'step-completed-revenue': {
    en: 'Filter & Sum',
    zh: '过滤汇总',
  },
};

export function formatLoadMoreItems(batch: number, remaining: number, locale: Locale): string {
  const step = Math.min(batch, remaining);
  if (locale === 'zh') {
    return `再加载 ${step} 项（剩余 ${remaining.toLocaleString('en-US')} 项）`;
  }
  return `Load +${step} more (${remaining.toLocaleString('en-US')} left)`;
}

export function formatTableShowingRows(shown: number, total: number, locale: Locale): string {
  if (locale === 'zh') {
    return `已显示 ${shown.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} 行`;
  }
  return `Showing ${shown.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} rows`;
}

export function formatRawTruncatedNotice(totalSizeLabel: string, locale: Locale): string {
  if (locale === 'zh') {
    return `数据较大（${totalSizeLabel}），源码仅预览前 500 KB（复制/下载仍为完整数据）`;
  }
  return `Large output (${totalSizeLabel}) — showing first 500 KB (Copy/Download exports full data)`;
}

export function formatLargeFileLoadedToast(sizeLabel: string, locale: Locale): string {
  if (locale === 'zh') {
    return `已加载大文件（${sizeLabel}），已开启防卡死模式`;
  }
  return `Loaded large file (${sizeLabel}) with fast anti-freeze mode`;
}

