/**
 * 字段映射组件 - 智能识别和映射数据字段
 */
class FieldMapperComponent {
    constructor() {
        this.fieldMappings = new Map();
        this.detectedFields = [];
        this.requiredFields = [
            { key: 'question', name: '题目', type: 'text', required: true },
            { key: 'correctAnswer', name: '正确答案', type: 'option', required: true },
            { key: 'predictedAnswer', name: '预测答案', type: 'option', required: true },
            { key: 'timestamp', name: '时间', type: 'datetime', required: true },
            { key: 'modelResponse', name: '大模型回复', type: 'text', required: false }
        ];
        this.fieldPatterns = {
            question: [/题目[:：]?/i, /question[:：]?/i, /问题[:：]?/i, /prompt[:：]?/i],
            correctAnswer: [/正确答案[:：]?/i, /correct.*answer[:：]?/i, /标准答案[:：]?/i, /answer[:：]?/i],
            predictedAnswer: [/预测答案[:：]?/i, /predicted.*answer[:：]?/i, /模型答案[:：]?/i, /prediction[:：]?/i],
            timestamp: [/时间[:：]?/i, /time[:：]?/i, /timestamp[:：]?/i, /日期[:：]?/i, /date[:：]?/i],
            modelResponse: [/大模型.*回复[:：]?/i, /model.*response[:：]?/i, /完整回复[:：]?/i, /response[:：]?/i]
        };
    }

    /**
     * 分析文件结构
     * @param {string} content - 文件内容
     * @returns {Object} 分析结果
     */
    analyzeFileStructure(content) {
        const detectionResult = this.detectFields(content);
        const isStandardFormat = this.isStandardFormat(content);
        
        return {
            detectedFields: detectionResult.detectedFields,
            confidence: detectionResult.confidence,
            isStandardFormat: isStandardFormat,
            fieldMapping: isStandardFormat ? this.getStandardMapping() : null
        };
    }
    
    /**
     * 检查是否为标准格式
     * @param {string} content - 文件内容
     * @returns {boolean}
     */
    isStandardFormat(content) {
        const standardPatterns = [
            /题目[:：]/i,
            /正确答案[:：]/i,
            /预测答案[:：]/i,
            /时间[:：]/i
        ];
        
        return standardPatterns.every(pattern => pattern.test(content));
    }
    
    /**
     * 获取标准格式映射
     * @returns {Map}
     */
    getStandardMapping() {
        const mapping = new Map();
        mapping.set('question', {
            pattern: /题目[:：]?/i,
            validation: 'required',
            required: true
        });
        mapping.set('correctAnswer', {
            pattern: /正确答案[:：]?/i,
            validation: 'option',
            required: true
        });
        mapping.set('predictedAnswer', {
            pattern: /预测答案[:：]?/i,
            validation: 'option',
            required: true
        });
        mapping.set('timestamp', {
            pattern: /时间[:：]?/i,
            validation: 'datetime',
            required: true
        });
        mapping.set('modelResponse', {
            pattern: /大模型.*回复[:：]?/i,
            validation: 'required',
            required: false
        });
        return mapping;
    }
    
    /**
     * 智能检测文件中的字段
     * @param {string} content - 文件内容
     * @returns {Object} 检测结果
     */
    detectFields(content) {
        const lines = content.split('\n');
        const detectedFields = new Set();
        const fieldSamples = new Map();
        
        // 分析前50行来检测字段模式
        const sampleLines = lines.slice(0, Math.min(50, lines.length));
        
        for (const line of sampleLines) {
            const trimmedLine = line.trim();
            if (!trimmedLine || trimmedLine.startsWith('=')) continue;
            
            // 检测字段标识符
            for (const [fieldKey, patterns] of Object.entries(this.fieldPatterns)) {
                for (const pattern of patterns) {
                    if (pattern.test(trimmedLine)) {
                        detectedFields.add(fieldKey);
                        
                        // 提取字段值作为样本
                        const colonIndex = trimmedLine.search(/[:：]/);
                        if (colonIndex !== -1) {
                            const value = trimmedLine.substring(colonIndex + 1).trim();
                            if (value) {
                                if (!fieldSamples.has(fieldKey)) {
                                    fieldSamples.set(fieldKey, []);
                                }
                                fieldSamples.get(fieldKey).push(value);
                            }
                        }
                        break;
                    }
                }
            }
        }
        
        // 转换为数组并添加样本数据
        this.detectedFields = Array.from(detectedFields).map(fieldKey => {
            const fieldConfig = this.requiredFields.find(f => f.key === fieldKey);
            return {
                key: fieldKey,
                name: fieldConfig ? fieldConfig.name : fieldKey,
                type: fieldConfig ? fieldConfig.type : 'text',
                required: fieldConfig ? fieldConfig.required : false,
                samples: fieldSamples.get(fieldKey) || [],
                detected: true
            };
        });
        
        // 添加未检测到的必需字段
        for (const requiredField of this.requiredFields) {
            if (!detectedFields.has(requiredField.key)) {
                this.detectedFields.push({
                    ...requiredField,
                    samples: [],
                    detected: false
                });
            }
        }
        
        return {
            detectedFields: this.detectedFields,
            confidence: detectedFields.size / this.requiredFields.filter(f => f.required).length
        };
    }
    
    /**
     * 应用建议的映射到检测字段
     * @param {Array} detectedFields - 检测到的字段
     * @param {Map} suggestedMapping - 建议的映射配置
     * @returns {Array} 更新后的字段数组
     */
    applySuggestedMapping(detectedFields, suggestedMapping) {
        return detectedFields.map(field => {
            if (suggestedMapping.has(field.key)) {
                const suggestion = suggestedMapping.get(field.key);
                return {
                    ...field,
                    suggestedPattern: suggestion.pattern ? suggestion.pattern.source : null,
                    suggestedValidation: suggestion.validation || field.type
                };
            }
            return field;
        });
    }
    
    /**
     * 创建字段映射界面
     * @param {Object} detectionResult - 字段检测结果
     * @param {Map} suggestedMapping - 建议的映射配置
     * @returns {HTMLElement} 映射界面元素
     */
    createMappingInterface(detectionResult, suggestedMapping = null) {
        let fields = detectionResult.detectedFields;
        
        // 如果有建议的映射，预填充到检测字段中
        if (suggestedMapping) {
            fields = this.applySuggestedMapping(fields, suggestedMapping);
        }
        
        const container = document.createElement('div');
        container.className = 'field-mapper-container';
        
        container.innerHTML = `
            <div class="field-mapper-header">
                <h3>字段映射配置</h3>
                <p class="detection-info">
                    检测置信度: ${(detectionResult.confidence * 100).toFixed(1)}%
                    (${detectionResult.detectedFields.filter(f => f.detected).length}/${this.requiredFields.filter(f => f.required).length} 个必需字段已检测)
                </p>
            </div>
            <div class="field-mapping-list">
                ${this.renderFieldMappings(fields)}
            </div>
            <div class="field-mapper-actions">
                <button type="button" class="btn btn-secondary" id="auto-detect-btn">重新检测</button>
                <button type="button" class="btn btn-primary" id="confirm-mapping-btn">确认映射</button>
            </div>
        `;
        
        this.bindMappingEvents(container);
        return container;
    }
    
    /**
     * 渲染字段映射列表
     */
    renderFieldMappings(fields) {
        return fields.map(field => `
            <div class="field-mapping-item ${field.required ? 'required' : ''}" data-field="${field.key}">
                <div class="field-info">
                    <label class="field-label">
                        ${field.name}
                        ${field.required ? '<span class="required-mark">*</span>' : ''}
                    </label>
                    <div class="field-status">
                        <span class="status-badge ${field.detected ? 'detected' : 'missing'}">
                            ${field.detected ? '已检测' : '未检测'}
                        </span>
                    </div>
                </div>
                
                <div class="field-pattern">
                    <label>字段标识符模式:</label>
                    <input type="text" 
                           class="field-pattern-input" 
                           value="${field.suggestedPattern || this.getDefaultPattern(field.key)}" 
                           placeholder="例如: 题目:, Question:">
                </div>
                
                ${field.samples.length > 0 ? `
                    <div class="field-samples">
                        <label>检测到的样本:</label>
                        <div class="samples-list">
                            ${field.samples.slice(0, 3).map(sample => 
                                `<span class="sample-item">${this.escapeHtml(sample.substring(0, 50))}${sample.length > 50 ? '...' : ''}</span>`
                            ).join('')}
                        </div>
                    </div>
                ` : ''}
                
                <div class="field-validation">
                    <label>验证规则:</label>
                    <select class="validation-select">
                        <option value="none">无验证</option>
                        <option value="required" ${(field.suggestedValidation === 'required' || field.required) ? 'selected' : ''}>必填</option>
                        <option value="option" ${(field.suggestedValidation === 'option' || field.type === 'option') ? 'selected' : ''}>选项(A-Z)</option>
                        <option value="datetime" ${(field.suggestedValidation === 'datetime' || field.type === 'datetime') ? 'selected' : ''}>日期时间</option>
                    </select>
                </div>
            </div>
        `).join('');
    }
    
    /**
     * 获取字段的默认模式
     */
    getDefaultPattern(fieldKey) {
        const patterns = this.fieldPatterns[fieldKey];
        return patterns ? patterns[0].source.replace(/\[\:\：\]\?/g, ':').replace(/\\i/g, '') : '';
    }
    
    /**
     * 绑定映射界面事件
     */
    bindMappingEvents(container) {
        // 重新检测按钮
        const autoDetectBtn = container.querySelector('#auto-detect-btn');
        autoDetectBtn?.addEventListener('click', () => {
            this.triggerRedetection();
        });
        
        // 确认映射按钮
        const confirmBtn = container.querySelector('#confirm-mapping-btn');
        confirmBtn?.addEventListener('click', () => {
            this.confirmMapping(container);
        });
        
        // 字段模式输入变化
        const patternInputs = container.querySelectorAll('.field-pattern-input');
        patternInputs.forEach(input => {
            input.addEventListener('input', (e) => {
                this.updateFieldPattern(e.target);
            });
        });
    }
    
    /**
     * 确认字段映射
     */
    confirmMapping(container) {
        const mappings = new Map();
        const fieldItems = container.querySelectorAll('.field-mapping-item');
        
        fieldItems.forEach(item => {
            const fieldKey = item.dataset.field;
            const patternInput = item.querySelector('.field-pattern-input');
            const validationSelect = item.querySelector('.validation-select');
            
            if (patternInput.value.trim()) {
                mappings.set(fieldKey, {
                    pattern: new RegExp(patternInput.value.trim(), 'i'),
                    validation: validationSelect.value,
                    required: validationSelect.value === 'required' || 
                             this.requiredFields.find(f => f.key === fieldKey)?.required
                });
            }
        });
        
        this.fieldMappings = mappings;
        this.onMappingConfirmed?.(mappings);
    }
    
    /**
     * 显示字段映射对话框
     * @param {string} fileId - 文件ID
     * @param {Array} detectedFields - 检测到的字段
     * @param {string} content - 文件内容
     * @param {Map} suggestedMapping - 建议的映射配置
     */
    showMappingDialog(fileId, detectedFields, content, suggestedMapping = null) {
        // 如果有建议的映射，预填充到检测字段中
        if (suggestedMapping) {
            detectedFields = this.applySuggestedMapping(detectedFields, suggestedMapping);
        }
        
        // 创建模态对话框
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content field-mapping-modal">
                <div class="modal-header">
                    <h3>字段映射配置</h3>
                    <button type="button" class="modal-close" data-action="cancel">&times;</button>
                </div>
                <div class="modal-body">
                    ${this.createMappingInterface({ detectedFields }).outerHTML}
                </div>
            </div>
        `;
        
        // 绑定事件
        modal.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal-overlay') || e.target.dataset.action === 'cancel') {
                this.closeMappingDialog(modal, fileId, false);
            }
        });
        
        const confirmBtn = modal.querySelector('#confirm-mapping-btn');
        confirmBtn?.addEventListener('click', () => {
            this.closeMappingDialog(modal, fileId, true);
        });
        
        document.body.appendChild(modal);
        this.currentModal = modal;
        this.currentFileId = fileId;
        this.currentContent = content;
    }
    
    /**
     * 关闭字段映射对话框
     * @param {HTMLElement} modal - 模态对话框元素
     * @param {string} fileId - 文件ID
     * @param {boolean} confirmed - 是否确认映射
     */
    closeMappingDialog(modal, fileId, confirmed) {
        if (confirmed) {
            const mapping = this.extractMappingFromDialog(modal);
            this.onMappingConfirmed?.(fileId, mapping);
        } else {
            this.onMappingCancelled?.(fileId);
        }
        
        document.body.removeChild(modal);
        this.currentModal = null;
        this.currentFileId = null;
        this.currentContent = null;
    }
    
    /**
     * 从对话框提取映射配置
     * @param {HTMLElement} modal - 模态对话框元素
     * @returns {Map} 字段映射
     */
    extractMappingFromDialog(modal) {
        const mapping = new Map();
        const fieldItems = modal.querySelectorAll('.field-mapping-item');
        
        fieldItems.forEach(item => {
            const fieldKey = item.dataset.field;
            const patternInput = item.querySelector('.field-pattern-input');
            const validationSelect = item.querySelector('.validation-select');
            
            if (patternInput.value.trim()) {
                mapping.set(fieldKey, {
                    pattern: new RegExp(patternInput.value.trim(), 'i'),
                    validation: validationSelect.value,
                    required: validationSelect.value === 'required' || 
                             this.requiredFields.find(f => f.key === fieldKey)?.required
                });
            }
        });
        
        return mapping;
    }
    
    /**
     * 解析记录
     * @param {string} content - 文件内容
     * @param {Map} fieldMapping - 字段映射
     * @returns {Array} 解析的记录数组
     */
    parseRecords(content, fieldMapping) {
        const lines = content.split('\n');
        return this.parseWithMapping(lines, fieldMapping);
    }
    
    /**
     * 使用映射解析记录
     * @param {Array} lines - 文件行数组
     * @param {Map} fieldMapping - 字段映射（可选，使用当前映射如果未提供）
     * @returns {Array} 解析的记录数组
     */
    parseWithMapping(lines, fieldMapping = null) {
        const mapping = fieldMapping || this.fieldMappings;
        const records = [];
        let currentRecord = null;
        let currentField = null;
        let fieldContent = [];
        
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            
            if (!line || line.startsWith('=')) {
                continue;
            }
            
            // 检查是否匹配任何字段模式
            let matchedField = null;
            for (const [fieldKey, fieldConfig] of mapping) {
                if (fieldConfig.pattern.test(line)) {
                    matchedField = fieldKey;
                    break;
                }
            }
            
            if (matchedField) {
                // 保存上一个字段
                if (currentRecord && currentField) {
                    this.saveFieldContent(currentRecord, currentField, fieldContent);
                }
                
                // 如果是新记录的开始字段（通常是题目）
                if (matchedField === 'question' || (!currentRecord && matchedField)) {
                    if (currentRecord && this.isRecordValid(currentRecord, mapping)) {
                        records.push(currentRecord);
                    }
                    currentRecord = { index: records.length + 1 };
                }
                
                currentField = matchedField;
                const colonIndex = line.search(/[:：]/);
                const afterColon = colonIndex !== -1 ? line.substring(colonIndex + 1).trim() : '';
                fieldContent = afterColon ? [afterColon] : [];
            } else if (currentField) {
                fieldContent.push(line);
            }
        }
        
        // 保存最后的字段和记录
        if (currentRecord && currentField) {
            this.saveFieldContent(currentRecord, currentField, fieldContent);
        }
        if (currentRecord && this.isRecordValid(currentRecord, mapping)) {
            records.push(currentRecord);
        }
        
        return records;
    }
    
    /**
     * 保存字段内容
     */
    saveFieldContent(record, fieldKey, content) {
        const fieldValue = content.length > 0 ? content.join('\n').trim() : '';
        record[fieldKey] = fieldValue;
    }
    
    /**
     * 验证记录是否有效
     */
    isRecordValid(record, fieldMapping = null) {
        const mapping = fieldMapping || this.fieldMappings;
        for (const [fieldKey, fieldConfig] of mapping) {
            if (fieldConfig.required && !record[fieldKey]) {
                return false;
            }
        }
        return true;
    }
    
    /**
     * 验证单条记录
     */
    validateRecord(record, fieldMapping = null) {
        const validation = { isValid: true, errors: [] };
        const mapping = fieldMapping || this.fieldMappings;
        
        for (const [fieldKey, fieldConfig] of mapping) {
            const value = record[fieldKey];
            
            if (fieldConfig.required && !value) {
                validation.errors.push(`${this.getFieldName(fieldKey)}不能为空`);
                continue;
            }
            
            if (value && fieldConfig.validation) {
                switch (fieldConfig.validation) {
                    case 'option':
                        if (!/^[A-Z]$/.test(value)) {
                            validation.errors.push(`${this.getFieldName(fieldKey)}必须是A-Z中的一个字母`);
                        }
                        break;
                    case 'datetime':
                        if (!/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(value)) {
                            validation.errors.push(`${this.getFieldName(fieldKey)}格式不正确，应为：YYYY-MM-DD HH:mm:ss`);
                        }
                        break;
                }
            }
        }
        
        validation.isValid = validation.errors.length === 0;
        return validation;
    }
    
    /**
     * 获取字段显示名称
     */
    getFieldName(fieldKey) {
        const field = this.requiredFields.find(f => f.key === fieldKey);
        return field ? field.name : fieldKey;
    }
    
    /**
     * HTML转义
     */
    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
    
    /**
     * 设置映射确认回调
     */
    onMappingConfirmed(callback) {
        this.onMappingConfirmed = callback;
    }
    
    /**
     * 触发重新检测
     */
    triggerRedetection() {
        this.onRedetectionRequested?.();
    }
    
    /**
     * 设置重新检测回调
     */
    onRedetectionRequested(callback) {
        this.onRedetectionRequested = callback;
    }
    
    /**
     * 获取当前映射配置
     */
    getCurrentMappings() {
        return this.fieldMappings;
    }
    
    /**
     * 重置映射配置
     */
    reset() {
        this.fieldMappings.clear();
        this.detectedFields = [];
    }
}

// 导出组件
if (typeof module !== 'undefined' && module.exports) {
    module.exports = FieldMapperComponent;
} else {
    window.FieldMapperComponent = FieldMapperComponent;
}