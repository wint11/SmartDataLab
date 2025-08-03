/**
 * 文件上传组件
 * @fileoverview 处理txt文件上传、格式验证和预览功能
 */

class UploadComponent {
    constructor() {
        this.files = []; // 统一管理所有文件
        this.uploadedFiles = [];
        this.isUploading = false;
        this.uploadInProgress = false;
        this.eventEmitter = new EventEmitter();
        this.fieldMapper = new FieldMapperComponent();
        this.pendingFiles = new Map(); // 等待字段映射确认的文件
        
        // 文件类型限制
        this.allowedTypes = {
            'text/plain': '.txt',
            'application/json': '.json'
        };
        
        // 文件大小限制 (10MB)
        this.maxFileSize = 10 * 1024 * 1024;
        
        this.init();
        this.setupFieldMapperCallbacks();
    }

    /**
     * 初始化组件
     */
    init() {
        this.bindEvents();
        this.loadStoredFiles();
        this.updateUI();
    }

    /**
     * 设置字段映射器回调
     */
    setupFieldMapperCallbacks() {
        this.fieldMapper.onMappingConfirmed = (fileId, mapping) => {
            this.handleMappingConfirmed(fileId, mapping);
        };
        
        this.fieldMapper.onMappingCancelled = (fileId) => {
            this.handleMappingCancelled(fileId);
        };
    }

    /**
     * 绑定事件
     */
    bindEvents() {
        // 防止重复绑定事件
        if (this.eventsbound) {
            return;
        }
        
        const uploadZone = DOMUtils.$('#upload-zone');
        const fileInput = DOMUtils.$('#file-input');

        if (uploadZone && fileInput) {
            // 保存事件处理函数的引用，以便后续移除
            this.eventHandlers = {
                dragover: (e) => {
                    e.preventDefault();
                    DOMUtils.addClass(uploadZone, 'dragover');
                },
                dragleave: (e) => {
                    e.preventDefault();
                    DOMUtils.removeClass(uploadZone, 'dragover');
                },
                drop: (e) => {
                    e.preventDefault();
                    DOMUtils.removeClass(uploadZone, 'dragover');
                    this.handleFiles(e.dataTransfer.files);
                },
                click: () => {
                    fileInput.click();
                },
                change: (e) => {
                    this.handleFiles(e.target.files);
                    // 清空input值，防止重复选择同一文件时不触发change事件
                    e.target.value = '';
                },
                documentClick: (e) => {
                    if (e.target.classList.contains('clear-files-btn')) {
                        this.clearAllFiles();
                    }
                }
            };

            // 绑定拖拽事件
            DOMUtils.on(uploadZone, 'dragover', this.eventHandlers.dragover);
            DOMUtils.on(uploadZone, 'dragleave', this.eventHandlers.dragleave);
            DOMUtils.on(uploadZone, 'drop', this.eventHandlers.drop);

            // 点击上传
            DOMUtils.on(uploadZone, 'click', this.eventHandlers.click);

            // 文件选择
            DOMUtils.on(fileInput, 'change', this.eventHandlers.change);

            // 清空文件按钮
            DOMUtils.on(document, 'click', this.eventHandlers.documentClick);
            
            this.eventsbound = true;
        }
    }

    /**
     * 处理文件
     * @param {FileList} files - 文件列表
     */
    async handleFiles(files) {
        if (!files || files.length === 0) return;

        this.isUploading = true;
        this.uploadInProgress = true;
        this.showProgress(true);

        const fileArray = Array.from(files);
        const validFiles = [];
        const invalidFiles = [];

        // 验证文件
        for (const file of fileArray) {
            // 检查是否已经上传过同名文件
            const isDuplicate = this.uploadedFiles.some(uploadedFile => 
                uploadedFile.name === file.name && uploadedFile.size === file.size
            );
            
            if (isDuplicate) {
                this.showAlert('warning', `文件 "${file.name}" 已经上传过了`);
                continue;
            }
            
            if (this.validateFile(file)) {
                validFiles.push(file);
            } else {
                invalidFiles.push(file);
            }
        }

        // 显示无效文件警告
        if (invalidFiles.length > 0) {
            this.showAlert('warning', `以下文件格式不支持：${invalidFiles.map(f => f.name).join(', ')}`);
        }

        // 处理有效文件
        for (let i = 0; i < validFiles.length; i++) {
            const file = validFiles[i];
            try {
                await this.processFile(file, i, validFiles.length);
            } catch (error) {
                console.error(`处理文件失败 (${file.name}):`, error);
                this.showAlert('error', `处理文件失败: ${file.name}`);
            }
        }

        this.isUploading = false;
        this.uploadInProgress = false;
        this.showProgress(false);
        this.updateUI();
        this.saveFilesToStorage();
        
        // 触发文件上传完成事件
        if (validFiles.length > 0) {
            this.eventEmitter.emit(EVENTS.FILE_UPLOAD_COMPLETE, {
                files: validFiles,
                totalFiles: this.uploadedFiles.length,
                validFiles: this.getValidFiles().length
            });
        }
    }

    /**
     * 验证文件
     * @param {File} file - 文件对象
     * @returns {boolean}
     */
    validateFile(file) {
        // 检查文件类型
        const isValidType = Object.keys(this.allowedTypes).includes(file.type) ||
                           Object.values(this.allowedTypes).some(ext => file.name.toLowerCase().endsWith(ext));
        
        if (!isValidType) {
            return false;
        }

        // 检查文件大小
        if (file.size > this.maxFileSize) {
            return false;
        }

        return true;
    }

    /**
     * 处理单个文件
     * @param {File} file - 文件对象
     * @param {number} index - 当前索引
     * @param {number} total - 总数
     */
    async processFile(file, index, total) {
        const progress = ((index + 1) / total) * 100;
        this.updateProgress(progress, `正在处理: ${file.name}`);

        try {
            // 读取文件内容
            const content = await this.readFileContent(file);
            
            // 分析文件格式
            const formatAnalysis = this.analyzeFileFormat(content);
            
            // 创建文件对象
            const fileObj = {
                id: DataUtils.generateId('file'),
                name: file.name,
                size: file.size,
                lastModified: file.lastModified,
                content: content,
                format: formatAnalysis,
                uploadTime: new Date().toISOString(),
                status: formatAnalysis.isValid ? 'valid' : 'pending'
            };

            // 检查是否已存在相同的文件
            const existingFile = this.uploadedFiles.find(f => 
                f.name === file.name && 
                f.size === file.size && 
                f.lastModified === file.lastModified
            );
            
            if (existingFile) {
                this.showAlert('warning', `文件 ${file.name} 已存在，跳过重复上传`);
                return;
            }
            
            // 检查是否有已保存的字段映射配置
            const savedMapping = this.getSavedFieldMapping(file.name, file.size, file.lastModified);
            
            if (formatAnalysis.needsMapping && savedMapping) {
                // 有保存的映射配置，直接使用
                try {
                    // 先添加到pendingFiles，然后处理映射
                    this.pendingFiles.set(fileObj.id, fileObj);
                    this.handleMappingConfirmed(fileObj.id, savedMapping);
                    this.showAlert('success', `已自动应用保存的字段映射配置: ${file.name}`);
                } catch (error) {
                    console.warn('应用保存的映射配置失败，将显示映射界面:', error);
                    this.showFieldMappingDialog(fileObj);
                }
            } else if (formatAnalysis.needsMapping) {
                // 需要字段映射，暂存文件并显示映射界面
                this.pendingFiles.set(fileObj.id, fileObj);
                this.showFieldMappingDialog(fileObj);
            } else {
                // 标准格式，直接添加
                this.uploadedFiles.push(fileObj);
                this.eventEmitter.emit(EVENTS.FILE_UPLOAD_SUCCESS, fileObj);
            }

        } catch (error) {
            console.error(`读取文件失败 (${file.name}):`, error);
            throw error;
        }
    }

    /**
     * 读取文件内容
     * @param {File} file - 文件对象
     * @returns {Promise<string>}
     */
    readFileContent(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = (e) => {
                resolve(e.target.result);
            };
            
            reader.onerror = (e) => {
                reject(new Error(`读取文件失败: ${e.target.error}`));
            };
            
            reader.readAsText(file, 'utf-8');
        });
    }

    /**
     * 分析文件格式
     * @param {string} content - 文件内容
     * @returns {Object}
     */
    analyzeFileFormat(content) {
        const analysis = {
            isValid: false,
            format: null,
            records: [],
            errors: [],
            statistics: {
                totalLines: 0,
                totalRecords: 0,
                validRecords: 0,
                invalidRecords: 0
            },
            needsMapping: false,
            detectedFields: []
        };

        try {
            const lines = content.split('\n');
            analysis.statistics.totalLines = lines.length;
            
            // 使用字段映射器分析文件结构
            const structureAnalysis = this.fieldMapper.analyzeFileStructure(content);
            
            if (structureAnalysis.detectedFields.length > 0) {
                analysis.detectedFields = structureAnalysis.detectedFields;
                analysis.needsMapping = true; // 总是允许用户编辑字段映射
                analysis.isStandardFormat = structureAnalysis.isStandardFormat;
                analysis.suggestedMapping = structureAnalysis.fieldMapping;
                
                if (structureAnalysis.isStandardFormat) {
                    // 标准格式，但仍然需要用户确认
                    analysis.isValid = false;
                    analysis.format = 'standard';
                    analysis.errors.push('检测到标准格式，请确认或编辑字段映射');
                } else {
                    // 需要用户确认字段映射
                    analysis.isValid = false;
                    analysis.format = 'custom';
                    analysis.errors.push('检测到自定义格式，需要进行字段映射');
                }
            } else {
                analysis.errors.push('未识别到有效的数据格式');
            }

        } catch (error) {
            analysis.errors.push(`文件分析失败: ${error.message}`);
        }

        return analysis;
    }

    /**
     * 使用字段映射解析记录
     * @param {string} content - 文件内容
     * @param {Object} fieldMapping - 字段映射配置
     * @returns {Array} 解析出的记录数组
     */
    parseRecordsWithMapping(content, fieldMapping) {
        return this.fieldMapper.parseRecords(content, fieldMapping);
    }

    /**
     * 显示字段映射对话框
     * @param {Object} fileObj - 文件对象
     */
    showFieldMappingDialog(fileObj) {
        this.fieldMapper.showMappingDialog(
            fileObj.id, 
            fileObj.format.detectedFields, 
            fileObj.content,
            fileObj.format.suggestedMapping
        );
    }

    /**
     * 处理字段映射确认
     * @param {string} fileId - 文件ID
     * @param {Object} mapping - 字段映射
     */
    handleMappingConfirmed(fileId, mapping) {
        let fileObj = this.pendingFiles.get(fileId);
        
        // 如果在pendingFiles中找不到，可能是从processFile直接调用的
        if (!fileObj) {
            // 尝试从uploadedFiles中查找
            fileObj = this.uploadedFiles.find(f => f.id === fileId);
            if (!fileObj) {
                console.warn('未找到文件对象:', fileId);
                return;
            }
        }

        try {
             // 使用确认的映射重新解析文件
             const records = this.parseRecordsWithMapping(fileObj.content, mapping);
             
             // 验证每条记录
             let validCount = 0;
             let invalidCount = 0;
             const errors = [];
             
             records.forEach((record, index) => {
                 const validation = this.fieldMapper.validateRecord(record, mapping);
                 record.isValid = validation.isValid;
                 record.errors = validation.errors;
                 
                 if (record.isValid) {
                     validCount++;
                 } else {
                     invalidCount++;
                     errors.push(...validation.errors.map(err => `记录${index + 1}: ${err}`));
                 }
             });
             
             // 更新文件对象
             fileObj.format.records = records;
             fileObj.format.statistics.totalRecords = records.length;
             fileObj.format.statistics.validRecords = validCount;
             fileObj.format.statistics.invalidRecords = invalidCount;
             fileObj.format.errors = errors;
             fileObj.format.isValid = true;
             fileObj.format.fieldMapping = mapping;
             fileObj.status = 'valid';
             fileObj.isValidated = true;
            
            // 移动到正式文件列表
            const wasInPending = this.pendingFiles.has(fileId);
            if (wasInPending) {
                this.pendingFiles.delete(fileId);
                this.uploadedFiles.push(fileObj);
            }
            
            // 同时更新files数组中的对应文件
            const fileIndex = this.files.findIndex(f => f.id === fileId);
            if (fileIndex !== -1) {
                this.files[fileIndex] = fileObj;
            } else {
                this.files.push(fileObj);
                if (!wasInPending) {
                    // 如果不是从pending移动过来的，需要添加到uploadedFiles
                    this.uploadedFiles.push(fileObj);
                }
            }
            
            this.updateUI();
            this.saveFilesToStorage();
            this.eventEmitter.emit(EVENTS.FILE_UPLOAD_SUCCESS, fileObj);
            this.showAlert('success', `文件 ${fileObj.name} 字段映射完成`);
            
        } catch (error) {
            console.error('字段映射处理失败:', error);
            this.showAlert('error', `字段映射失败: ${error.message}`);
        }
    }

    /**
     * 处理字段映射取消
     * @param {string} fileId - 文件ID
     */
    handleMappingCancelled(fileId) {
        const fileObj = this.pendingFiles.get(fileId);
        if (fileObj) {
            this.pendingFiles.delete(fileId);
            this.showAlert('info', `已取消文件 ${fileObj.name} 的字段映射`);
        }
    }

    /**
     * 获取已保存的字段映射配置
     * @param {string} fileName - 文件名
     * @param {number} fileSize - 文件大小
     * @param {number} lastModified - 最后修改时间
     * @returns {Object|null} 保存的字段映射配置
     */
    getSavedFieldMapping(fileName, fileSize, lastModified) {
        try {
            // 首先从当前已加载的文件中查找
            const currentFile = this.uploadedFiles.find(file => 
                file.name === fileName && 
                file.size === fileSize && 
                file.lastModified === lastModified &&
                file.format && 
                file.format.fieldMapping
            );
            
            if (currentFile) {
                return currentFile.format.fieldMapping;
            }
            
            // 如果当前文件中没有，再从localStorage查找
            const storedFiles = StorageUtils.getItem(STORAGE_KEYS.uploadedFiles) || [];
            
            const matchedFile = storedFiles.find(file => 
                file.name === fileName && 
                file.size === fileSize && 
                file.lastModified === lastModified &&
                file.format && 
                file.format.fieldMapping
            );
            
            return matchedFile ? matchedFile.format.fieldMapping : null;
        } catch (error) {
            console.warn('获取保存的字段映射配置失败:', error);
            return null;
        }
    }

    /**
     * 更新UI
     */
    updateUI() {
        this.renderFileList();
        this.updateStatistics();
    }

    /**
     * 渲染文件列表
     */
    renderFileList() {
        const container = DOMUtils.$('#file-list') || this.createFileListContainer();
        container.innerHTML = '';

        if (this.uploadedFiles.length === 0) {
            container.innerHTML = '<p class="text-muted text-center">暂无上传的文件</p>';
            return;
        }

        this.uploadedFiles.forEach(file => {
            const fileItem = this.createFileItem(file);
            container.appendChild(fileItem);
        });
    }

    /**
     * 创建文件列表容器
     * @returns {Element}
     */
    createFileListContainer() {
        const uploadArea = DOMUtils.$('.upload-area');
        const container = DOMUtils.createElement('div', {
            id: 'file-list',
            className: 'file-list mt-4'
        });
        uploadArea.appendChild(container);
        return container;
    }

    /**
     * 创建文件项
     * @param {Object} file - 文件对象
     * @returns {Element}
     */
    createFileItem(file) {
        const item = DOMUtils.createElement('div', {
            className: `file-item ${file.status === 'valid' ? 'valid' : 'invalid'}`,
            dataset: { fileId: file.id }
        });

        const statusIcon = file.status === 'valid' ? '✓' : '⚠';
        const statusClass = file.status === 'valid' ? 'text-success' : 'text-warning';
        
        // 验证状态显示
        const isValidated = file.formatConfirmed === true;
        const validateBtnText = isValidated ? '已验证' : '验证';
        const validateBtnClass = isValidated ? 'btn-success' : 'btn-secondary';
        const validateBtnDisabled = isValidated ? 'disabled' : '';

        item.innerHTML = `
            <div class="file-info">
                <div class="file-icon ${statusClass}">${statusIcon}</div>
                <div class="file-details">
                    <h4>${file.name}</h4>
                    <p>大小: ${DataUtils.formatFileSize(file.size)} | 
                       记录数: ${file.format.statistics.totalRecords} | 
                       有效记录: ${file.format.statistics.validRecords}</p>
                    ${file.format.errors.length > 0 ? `<p class="text-error">错误: ${file.format.errors.slice(0, 3).join(', ')}${file.format.errors.length > 3 ? '...' : ''}</p>` : ''}
                    ${isValidated ? '<p class="text-success">✓ 格式已验证</p>' : ''}
                </div>
            </div>
            <div class="file-actions">
                <button class="btn btn-sm btn-secondary preview-btn" data-file-id="${file.id}">预览</button>
                <button class="btn btn-sm ${validateBtnClass} validate-btn" data-file-id="${file.id}" ${validateBtnDisabled}>${validateBtnText}</button>
                <button class="btn btn-sm btn-error remove-btn" data-file-id="${file.id}">删除</button>
            </div>
        `;

        // 绑定按钮事件
        const previewBtn = item.querySelector('.preview-btn');
        const validateBtn = item.querySelector('.validate-btn');
        const removeBtn = item.querySelector('.remove-btn');

        DOMUtils.on(previewBtn, 'click', () => this.previewFile(file.id));
        
        // 只有未验证的文件才能点击验证按钮
        if (!file.formatConfirmed) {
            DOMUtils.on(validateBtn, 'click', () => this.showValidationDialog(file.id));
        }
        
        DOMUtils.on(removeBtn, 'click', () => this.removeFile(file.id));

        return item;
    }

    /**
     * 预览文件
     * @param {string} fileId - 文件ID
     */
    previewFile(fileId) {
        // 先从files数组中查找，再从uploadedFiles中查找
        let file = this.files.find(f => f.id === fileId);
        if (!file) {
            file = this.uploadedFiles.find(f => f.id === fileId);
        }
        if (!file) return;

        const modal = this.createPreviewModal(file);
        document.body.appendChild(modal);
        DOMUtils.addClass(modal, 'active');
    }

    /**
     * 创建预览模态框
     * @param {Object} file - 文件对象
     * @returns {Element}
     */
    createPreviewModal(file) {
        const modal = DOMUtils.createElement('div', {
            className: 'modal-overlay preview-modal',
            id: 'preview-modal'
        });

        // 初始化分页和筛选状态
        this.previewState = {
            currentPage: 1,
            pageSize: 10,
            filter: 'all', // all, valid, invalid
            searchTerm: '',
            records: file.format.records || []
        };

        modal.innerHTML = `
            <div class="modal-content preview-modal-content">
                <div class="modal-header">
                    <div class="modal-header-content">
                        <h3 class="file-title">文件预览: ${file.name}</h3>
                        <div class="file-statistics">
                            <div class="stat-item">
                                <span class="stat-value">${file.format.statistics.totalRecords}</span>
                                <span class="stat-label">总记录数</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value">${file.format.statistics.validRecords}</span>
                                <span class="stat-label">有效记录</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-value">${file.format.statistics.invalidRecords}</span>
                                <span class="stat-label">无效记录</span>
                            </div>
                        </div>
                    </div>
                    <button class="modal-close">&times;</button>
                </div>
                <div class="modal-body">
                    
                    <div class="preview-controls">
                        <div class="filter-controls">
                            <select class="filter-select" id="record-filter">
                                <option value="all">全部记录</option>
                                <option value="valid">有效记录</option>
                                <option value="invalid">无效记录</option>
                            </select>
                            <input type="text" class="search-input" id="record-search" placeholder="搜索记录内容...">
                        </div>
                        <div class="pagination-info">
                            <span id="pagination-text">显示第 1-10 条，共 ${this.previewState.records.length} 条记录</span>
                        </div>
                    </div>
                    
                    <div class="records-container">
                        <div class="records-list" id="records-list">
                            ${this.renderRecords()}
                        </div>
                        <div class="pagination-controls" id="pagination-controls">
                            ${this.renderPagination()}
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary modal-close">关闭</button>
                    ${file.isValidated ? 
                        `<button class="btn btn-warning reconfigure-fields-btn" data-file-id="${file.id}">重新配置字段</button>` : 
                        `<button class="btn btn-primary confirm-format-btn" data-file-id="${file.id}">确认格式正确</button>`
                    }
                </div>
            </div>
        `;

        // 绑定筛选和搜索事件
        this.bindPreviewEvents(modal, file);

        // 绑定关闭事件
        const closeButtons = modal.querySelectorAll('.modal-close');
        closeButtons.forEach(btn => {
            DOMUtils.on(btn, 'click', () => {
                document.body.removeChild(modal);
            });
        });

        // 绑定确认事件
        const confirmBtn = modal.querySelector('.confirm-format-btn');
        if (confirmBtn) {
            DOMUtils.on(confirmBtn, 'click', () => {
                this.confirmFileFormat(file.id);
                document.body.removeChild(modal);
            });
        }

        // 绑定重新配置字段事件
        const reconfigureBtn = modal.querySelector('.reconfigure-fields-btn');
        if (reconfigureBtn) {
            DOMUtils.on(reconfigureBtn, 'click', () => {
                this.reconfigureFields(file.id);
                document.body.removeChild(modal);
            });
        }

        // 点击背景关闭
        DOMUtils.on(modal, 'click', (e) => {
            if (e.target === modal) {
                document.body.removeChild(modal);
            }
        });

        return modal;
    }

    /**
     * 渲染记录列表
     * @returns {string}
     */
    renderRecords() {
        if (!this.previewState.records || this.previewState.records.length === 0) {
            return '<div class="no-records"><p>暂无记录数据，请先完成字段映射配置</p></div>';
        }

        // 筛选记录
        let filteredRecords = this.previewState.records;
        
        // 按状态筛选
        if (this.previewState.filter === 'valid') {
            filteredRecords = filteredRecords.filter(record => record.isValid);
        } else if (this.previewState.filter === 'invalid') {
            filteredRecords = filteredRecords.filter(record => !record.isValid);
        }
        
        // 按搜索词筛选
        if (this.previewState.searchTerm) {
            const searchTerm = this.previewState.searchTerm.toLowerCase();
            filteredRecords = filteredRecords.filter(record => {
                const content = [
                    record.题目 || record.question || '',
                    record.正确答案 || record.correctAnswer || '',
                    record.预测答案 || record.predictedAnswer || '',
                    record.大模型完整回复 || record.modelResponse || ''
                ].join(' ').toLowerCase();
                return content.includes(searchTerm);
            });
        }
        
        // 分页
        const startIndex = (this.previewState.currentPage - 1) * this.previewState.pageSize;
        const endIndex = startIndex + this.previewState.pageSize;
        const pageRecords = filteredRecords.slice(startIndex, endIndex);
        
        if (pageRecords.length === 0) {
            return '<div class="no-records"><p>没有找到匹配的记录</p></div>';
        }
        
        return pageRecords.map(record => {
            const 大模型回复 = record.大模型完整回复 || record.modelResponse || '';
            
            return `
                <div class="record-item ${record.isValid ? 'valid' : 'invalid'}" data-record-index="${record.index}">
                    <div class="record-header">
                        <span class="record-index">记录 ${record.index}</span>
                        <span class="record-status ${record.isValid ? 'valid' : 'invalid'}">
                            ${record.isValid ? '✓ 有效' : '✗ 无效'}
                        </span>
                        <button class="btn-expand" onclick="this.parentElement.parentElement.classList.toggle('expanded'); this.textContent = this.parentElement.parentElement.classList.contains('expanded') ? '收起详情' : '展开详情'">展开详情</button>
                    </div>
                    <div class="record-content">
                        <div class="record-field">
                            <label>题目:</label>
                            <span>${record.题目 || record.question || ''}</span>
                        </div>
                        <div class="record-field">
                            <label>正确答案:</label>
                            <span>${record.正确答案 || record.correctAnswer || ''}</span>
                        </div>
                        <div class="record-field">
                            <label>预测答案:</label>
                            <span>${record.预测答案 || record.predictedAnswer || ''}</span>
                        </div>
                        <div class="record-field">
                            <label>时间:</label>
                            <span>${record.时间 || record.timestamp || ''}</span>
                        </div>
                        ${record.errors && record.errors.length > 0 ? `
                            <div class="record-field error">
                                <label>错误:</label>
                                <span>${record.errors.join(', ')}</span>
                            </div>
                        ` : ''}
                    </div>
                    <div class="record-details">
                        <div class="record-field full-width">
                            <label>大模型完整回复:</label>
                            <div class="model-response">${大模型回复}</div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    /**
     * 渲染分页控件
     * @returns {string}
     */
    renderPagination() {
        if (!this.previewState.records || this.previewState.records.length === 0) {
            return '';
        }

        // 计算筛选后的总记录数
        let filteredRecords = this.previewState.records;
        if (this.previewState.filter === 'valid') {
            filteredRecords = filteredRecords.filter(record => record.isValid);
        } else if (this.previewState.filter === 'invalid') {
            filteredRecords = filteredRecords.filter(record => !record.isValid);
        }
        
        if (this.previewState.searchTerm) {
            const searchTerm = this.previewState.searchTerm.toLowerCase();
            filteredRecords = filteredRecords.filter(record => {
                const content = [
                    record.题目 || record.question || '',
                    record.正确答案 || record.correctAnswer || '',
                    record.预测答案 || record.predictedAnswer || '',
                    record.大模型完整回复 || record.modelResponse || ''
                ].join(' ').toLowerCase();
                return content.includes(searchTerm);
            });
        }
        
        const totalRecords = filteredRecords.length;
        const totalPages = Math.ceil(totalRecords / this.previewState.pageSize);
        
        if (totalPages <= 1) {
            return '';
        }
        
        let paginationHtml = '<div class="pagination">';
        
        // 上一页
        if (this.previewState.currentPage > 1) {
            paginationHtml += `<button class="page-btn" data-page="${this.previewState.currentPage - 1}">上一页</button>`;
        }
        
        // 页码
        const startPage = Math.max(1, this.previewState.currentPage - 2);
        const endPage = Math.min(totalPages, this.previewState.currentPage + 2);
        
        if (startPage > 1) {
            paginationHtml += `<button class="page-btn" data-page="1">1</button>`;
            if (startPage > 2) {
                paginationHtml += '<span class="page-ellipsis">...</span>';
            }
        }
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHtml += `<button class="page-btn ${i === this.previewState.currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
        }
        
        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                paginationHtml += '<span class="page-ellipsis">...</span>';
            }
            paginationHtml += `<button class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
        }
        
        // 下一页
        if (this.previewState.currentPage < totalPages) {
            paginationHtml += `<button class="page-btn" data-page="${this.previewState.currentPage + 1}">下一页</button>`;
        }
        
        paginationHtml += '</div>';
        
        // 添加页面跳转控件
        if (totalPages > 5) {
            paginationHtml += `
                <div class="page-jump">
                    <span class="page-jump-label">跳转到</span>
                    <input type="number" class="page-jump-input" id="page-jump-input" min="1" max="${totalPages}" value="${this.previewState.currentPage}">
                    <span class="page-jump-label">页</span>
                    <button class="page-jump-btn" id="page-jump-btn">跳转</button>
                </div>
            `;
        }
        
        return paginationHtml;
    }

    /**
     * 绑定预览事件
     * @param {Element} modal - 模态框元素
     * @param {Object} file - 文件对象
     */
    bindPreviewEvents(modal, file) {
        // 筛选事件
        const filterSelect = modal.querySelector('#record-filter');
        if (filterSelect) {
            DOMUtils.on(filterSelect, 'change', (e) => {
                this.previewState.filter = e.target.value;
                this.previewState.currentPage = 1;
                this.updatePreviewContent(modal);
            });
        }
        
        // 搜索事件
        const searchInput = modal.querySelector('#record-search');
        if (searchInput) {
            let searchTimeout;
            DOMUtils.on(searchInput, 'input', (e) => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    this.previewState.searchTerm = e.target.value;
                    this.previewState.currentPage = 1;
                    this.updatePreviewContent(modal);
                }, 300);
            });
        }
        
        // 分页事件
        DOMUtils.on(modal, 'click', (e) => {
            if (e.target.classList.contains('page-btn') && e.target.dataset.page) {
                this.previewState.currentPage = parseInt(e.target.dataset.page);
                this.updatePreviewContent(modal);
            }
            
            // 页面跳转事件
            if (e.target.id === 'page-jump-btn') {
                const input = modal.querySelector('#page-jump-input');
                if (input) {
                    const page = parseInt(input.value);
                    const totalPages = Math.ceil(this.previewState.records.length / this.previewState.pageSize);
                    if (page >= 1 && page <= totalPages) {
                        this.previewState.currentPage = page;
                        this.updatePreviewContent(modal);
                    } else {
                        alert(`请输入1到${totalPages}之间的页码`);
                        input.value = this.previewState.currentPage;
                    }
                }
            }
        });
        
        // 绑定回车键跳转
        DOMUtils.on(modal, 'keypress', (e) => {
            if (e.target.id === 'page-jump-input' && e.key === 'Enter') {
                modal.querySelector('#page-jump-btn')?.click();
            }
        });
    }

    /**
     * 更新预览内容
     * @param {Element} modal - 模态框元素
     */
    updatePreviewContent(modal) {
        const recordsList = modal.querySelector('#records-list');
        const paginationControls = modal.querySelector('#pagination-controls');
        const paginationText = modal.querySelector('#pagination-text');
        
        if (recordsList) {
            recordsList.innerHTML = this.renderRecords();
        }
        
        if (paginationControls) {
            paginationControls.innerHTML = this.renderPagination();
        }
        
        if (paginationText) {
            // 计算当前显示的记录范围
            let filteredRecords = this.previewState.records;
            if (this.previewState.filter === 'valid') {
                filteredRecords = filteredRecords.filter(record => record.isValid);
            } else if (this.previewState.filter === 'invalid') {
                filteredRecords = filteredRecords.filter(record => !record.isValid);
            }
            
            if (this.previewState.searchTerm) {
                const searchTerm = this.previewState.searchTerm.toLowerCase();
                filteredRecords = filteredRecords.filter(record => {
                    const content = [
                        record.题目 || record.question || '',
                        record.正确答案 || record.correctAnswer || '',
                        record.预测答案 || record.predictedAnswer || '',
                        record.大模型完整回复 || record.modelResponse || ''
                    ].join(' ').toLowerCase();
                    return content.includes(searchTerm);
                });
            }
            
            const totalRecords = filteredRecords.length;
            const startIndex = (this.previewState.currentPage - 1) * this.previewState.pageSize + 1;
            const endIndex = Math.min(startIndex + this.previewState.pageSize - 1, totalRecords);
            
            paginationText.textContent = `显示第 ${startIndex}-${endIndex} 条，共 ${totalRecords} 条记录`;
        }
    }

    /**
     * 重新配置字段
     * @param {string} fileId - 文件ID
     */
    reconfigureFields(fileId) {
        const file = this.files.find(f => f.id === fileId);
        if (file) {
            // 重置验证状态
            file.isValidated = false;
            // 显示字段映射对话框
            this.showFieldMappingDialog(file);
            // 更新UI
            this.updateUI();
        }
    }

    /**
     * 确认文件格式
     * @param {string} fileId - 文件ID
     */
    confirmFileFormat(fileId) {
        const file = this.uploadedFiles.find(f => f.id === fileId);
        if (file) {
            file.formatConfirmed = true;
            this.showAlert('success', `文件 ${file.name} 格式确认成功`);
            this.updateUI();
            this.saveFilesToStorage();
        }
    }

    /**
     * 显示验证对话框
     * @param {string} fileId - 文件ID
     */
    showValidationDialog(fileId) {
        const file = this.uploadedFiles.find(f => f.id === fileId);
        if (!file) return;

        const message = file.format.isValid 
            ? `文件 ${file.name} 格式验证通过！\n总记录数: ${file.format.statistics.totalRecords}\n有效记录: ${file.format.statistics.validRecords}\n是否确认此格式正确？`
            : `文件 ${file.name} 格式验证失败！\n错误信息: ${file.format.errors.slice(0, 3).join('\n')}\n是否仍要继续使用此文件？`;

        if (confirm(message)) {
            this.confirmFileFormat(fileId);
        }
    }

    /**
     * 移除文件
     * @param {string} fileId - 文件ID
     */
    removeFile(fileId) {
        if (confirm('确定要删除此文件吗？')) {
            this.uploadedFiles = this.uploadedFiles.filter(f => f.id !== fileId);
            this.updateUI();
            this.saveFilesToStorage();
            this.showAlert('success', '文件删除成功');
        }
    }

    /**
     * 清空所有文件
     */
    clearAllFiles() {
        if (this.uploadedFiles.length === 0) return;
        
        if (confirm('确定要清空所有文件吗？')) {
            this.uploadedFiles = [];
            this.updateUI();
            this.saveFilesToStorage();
            this.showAlert('success', '所有文件已清空');
        }
    }

    /**
     * 更新统计信息
     */
    updateStatistics() {
        const totalFiles = this.uploadedFiles.length;
        const validFiles = this.uploadedFiles.filter(f => f.status === 'valid').length;
        const totalRecords = this.uploadedFiles.reduce((sum, f) => sum + f.format.statistics.totalRecords, 0);
        const validRecords = this.uploadedFiles.reduce((sum, f) => sum + f.format.statistics.validRecords, 0);

        // 更新仪表板统计
        const datasetCount = DOMUtils.$('#dataset-count');
        const taskCount = DOMUtils.$('#task-count');
        
        if (datasetCount) datasetCount.textContent = totalFiles;
        if (taskCount) taskCount.textContent = totalRecords;
    }

    /**
     * 显示进度
     * @param {boolean} show - 是否显示
     */
    showProgress(show) {
        const progressContainer = DOMUtils.$('.upload-progress') || this.createProgressContainer();
        
        if (show) {
            DOMUtils.addClass(progressContainer, 'active');
        } else {
            DOMUtils.removeClass(progressContainer, 'active');
        }
    }

    /**
     * 创建进度容器
     * @returns {Element}
     */
    createProgressContainer() {
        const uploadArea = DOMUtils.$('.upload-area');
        const container = DOMUtils.createElement('div', {
            className: 'upload-progress'
        });
        
        container.innerHTML = `
            <div class="progress">
                <div class="progress-bar" id="upload-progress-bar"></div>
            </div>
            <p class="progress-text" id="upload-progress-text">准备上传...</p>
        `;
        
        uploadArea.appendChild(container);
        return container;
    }

    /**
     * 更新进度
     * @param {number} percent - 进度百分比
     * @param {string} text - 进度文本
     */
    updateProgress(percent, text) {
        const progressBar = DOMUtils.$('#upload-progress-bar');
        const progressText = DOMUtils.$('#upload-progress-text');
        
        if (progressBar) {
            progressBar.style.width = `${percent}%`;
        }
        
        if (progressText) {
            progressText.textContent = text;
        }
    }

    /**
     * 显示提示信息
     * @param {string} type - 类型
     * @param {string} message - 消息
     */
    showAlert(type, message) {
        const alert = DOMUtils.createElement('div', {
            className: `alert alert-${type}`,
            role: 'alert'
        }, message);
        
        const container = DOMUtils.$('.upload-area');
        container.insertBefore(alert, container.firstChild);
        
        // 自动移除
        setTimeout(() => {
            if (alert.parentNode) {
                alert.parentNode.removeChild(alert);
            }
        }, 5000);
    }

    /**
     * 保存文件到本地存储
     */
    saveFilesToStorage() {
        try {
            // 检查存储使用情况
            const storageUsage = StorageUtils.getStorageUsage();
            if (storageUsage.usagePercent > 80) {
                this.showAlert('warning', 
                    `存储空间使用率已达 ${storageUsage.usagePercent.toFixed(1)}%，建议清理不需要的数据。当前使用: ${StorageUtils.formatBytes(storageUsage.totalSize)}`
                );
            }

            // 进一步压缩存储数据
            const filesToSave = this.uploadedFiles.map(file => {
                const compressedFile = {
                    id: file.id,
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    status: file.status,
                    formatConfirmed: file.formatConfirmed || false,
                    uploadTime: file.uploadTime || Date.now()
                };

                // 只保存格式验证的关键信息
                if (file.format) {
                    compressedFile.format = {
                        isValid: file.format.isValid || false,
                        statistics: {
                            totalRecords: file.format.statistics?.totalRecords || 0,
                            validRecords: file.format.statistics?.validRecords || 0,
                            invalidRecords: file.format.statistics?.invalidRecords || 0
                        },
                        // 保存字段映射配置
                        fieldMapping: file.format.fieldMapping || null,
                        // 只保存前3个错误信息
                        errors: file.format.errors ? file.format.errors.slice(0, 3) : []
                    };
                }

                // 只保存很少的内容用于预览（减少到500字符）
                if (file.content && file.content.length > 0) {
                    compressedFile.content = file.content.substring(0, 500);
                }

                return compressedFile;
            });

            StorageUtils.setItem(STORAGE_KEYS.uploadedFiles, filesToSave);
        } catch (error) {
            console.error('保存文件到存储失败:', error);
            // 如果存储失败，尝试只保存最基本的信息
            try {
                const minimalFiles = this.uploadedFiles.map(file => ({
                    id: file.id,
                    name: file.name,
                    size: file.size,
                    status: file.status,
                    formatConfirmed: file.formatConfirmed || false
                }));
                StorageUtils.setItem(STORAGE_KEYS.uploadedFiles, minimalFiles);
            } catch (minimalError) {
                console.error('保存最小文件信息也失败:', minimalError);
                this.showAlert('error', '存储空间不足，无法保存文件信息。请清理浏览器缓存或删除不需要的文件。');
            }
        }
    }

    /**
     * 从本地存储加载文件
     */
    loadStoredFiles() {
        const storedFiles = StorageUtils.getItem(STORAGE_KEYS.uploadedFiles, []);
        
        // 恢复文件状态，但需要重新读取完整内容
        this.uploadedFiles = storedFiles.map(file => {
            // 保持存储的基本信息和配置
            const restoredFile = {
                ...file,
                // 标记为需要重新加载内容
                needsContentReload: !file.content || file.content.length <= 500
            };
            
            // 确保files数组也包含这些文件
            const existingIndex = this.files.findIndex(f => f.id === file.id);
            if (existingIndex === -1) {
                this.files.push(restoredFile);
            }
            
            return restoredFile;
        });
    }

    /**
     * 获取上传的文件
     * @returns {Array}
     */
    getUploadedFiles() {
        return this.uploadedFiles;
    }

    /**
     * 获取有效文件
     * @returns {Array}
     */
    getValidFiles() {
        return this.uploadedFiles.filter(f => f.status === 'valid' && f.formatConfirmed);
    }

    /**
     * 检查是否正在上传
     * @returns {boolean}
     */
    isUploading() {
        return this.uploadInProgress || false;
    }

    /**
     * 刷新组件
     */
    refresh() {
        this.updateUI();
    }

    /**
     * 销毁组件
     */
    destroy() {
        // 移除事件监听器
        if (this.eventHandlers && this.eventsbound) {
            const uploadZone = DOMUtils.$('#upload-zone');
            const fileInput = DOMUtils.$('#file-input');
            
            if (uploadZone && fileInput) {
                DOMUtils.off(uploadZone, 'dragover', this.eventHandlers.dragover);
                DOMUtils.off(uploadZone, 'dragleave', this.eventHandlers.dragleave);
                DOMUtils.off(uploadZone, 'drop', this.eventHandlers.drop);
                DOMUtils.off(uploadZone, 'click', this.eventHandlers.click);
                DOMUtils.off(fileInput, 'change', this.eventHandlers.change);
                DOMUtils.off(document, 'click', this.eventHandlers.documentClick);
            }
            
            this.eventHandlers = null;
            this.eventsbound = false;
        }
        
        this.uploadedFiles = [];
        this.eventEmitter = null;
    }
}

// 导出上传组件
if (typeof module !== 'undefined' && module.exports) {
    module.exports = UploadComponent;
} else {
    window.UploadComponent = UploadComponent;
}