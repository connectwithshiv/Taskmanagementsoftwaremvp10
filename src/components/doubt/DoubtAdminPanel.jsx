import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Edit2, Save, X, Layers } from 'lucide-react';
import DoubtService from '../../services/doubtService';

const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'textarea', label: 'Textarea' },
  { value: 'number', label: 'Number' },
  { value: 'select', label: 'Dropdown' },
  { value: 'file', label: 'File upload' }
];

const emptyField = () => ({
  id: `field_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  label: '',
  type: 'text',
  required: false,
  placeholder: '',
  options: ''
});

const DoubtAdminPanel = ({ categories = [] }) => {
  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState(null);
  const [faqCategoryId, setFaqCategoryId] = useState('');
  const [faqs, setFaqs] = useState([]);
  const [categoriesList, setCategoriesList] = useState(categories);

  const [editor, setEditor] = useState({
    id: null,
    name: '',
    description: '',
    categoryIds: [],
    generalFields: [],
    questionFields: []
  });

  const [message, setMessage] = useState(null);

  useEffect(() => {
    const gatherCategories = () => {
      try {
        if (typeof window === 'undefined' || !window.localStorage) return;

        const sources = [];
        const categoryDataRaw = localStorage.getItem('categoryData');
        if (categoryDataRaw) {
          const parsed = JSON.parse(categoryDataRaw);
          if (Array.isArray(parsed?.categories)) {
            sources.push(...parsed.categories);
          }
        }

        const taskManagementRaw = localStorage.getItem('taskManagement_categories');
        if (taskManagementRaw) {
          const parsed = JSON.parse(taskManagementRaw);
          if (Array.isArray(parsed)) {
            sources.push(...parsed);
          }
        }

        const appCategoriesRaw = localStorage.getItem('app_categories');
        if (appCategoriesRaw) {
          const parsed = JSON.parse(appCategoriesRaw);
          if (Array.isArray(parsed)) {
            sources.push(...parsed);
          }
        }

        if (sources.length > 0) {
          const unique = [];
          const seen = new Set();
          sources.forEach((item) => {
            const id = item.id || item.categoryId || item.uid;
            const name = item.name || item.categoryName || item.title;
            if (!id || !name) return;
            if (!seen.has(id)) {
              seen.add(id);
              unique.push({
                id,
                name,
                status: item.status || 'active'
              });
            }
          });
          if (unique.length > 0) {
            setCategoriesList(unique);
            return;
          }
        }
      } catch (error) {
        console.warn('Failed to load categories for doubt admin panel:', error);
      }
    };

    gatherCategories();
  }, []);

  const loadForms = () => {
    const allForms = DoubtService.getAllForms();
    setForms(allForms);
  };

  const loadFaqs = (categoryId) => {
    if (!categoryId) {
      setFaqs([]);
      return;
    }
    const entries = DoubtService.getFaqsByCategory(categoryId);
    setFaqs(entries);
  };

  useEffect(() => {
    loadForms();
  }, []);

  useEffect(() => {
    loadFaqs(faqCategoryId);
  }, [faqCategoryId]);

  const handleEditForm = (formId) => {
    const form = forms.find((item) => item.id === formId);
    if (!form) return;
    setSelectedFormId(formId);
    setEditor({
      id: form.id,
      name: form.name,
      description: form.description || '',
      categoryIds: form.categoryIds || (form.categoryId ? [form.categoryId] : []),
      generalFields: (form.generalFields || []).map((field) => ({ ...field })),
      questionFields: (form.questionFields || []).map((field) => ({ ...field }))
    });
  };

  const resetEditor = () => {
    setSelectedFormId(null);
    setEditor({
      id: null,
      name: '',
      description: '',
      categoryIds: [],
      generalFields: [],
      questionFields: []
    });
  };

  const showMessage = (payload) => {
    setMessage(payload);
    setTimeout(() => setMessage(null), 4000);
  };

  const handleSaveForm = () => {
    if (!editor.name.trim()) {
      showMessage({ type: 'error', text: 'Form name is required' });
      return;
    }

    if (!editor.categoryIds.length) {
      showMessage({ type: 'error', text: 'Select at least one category' });
      return;
    }

    const normalizeField = (field) => {
      const base = { ...field };
      if (!base.id) {
        base.id = `field_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      }
      if (base.type === 'select') {
        base.options = (typeof base.options === 'string'
          ? base.options.split(',').map((opt) => opt.trim()).filter(Boolean)
          : base.options) || [];
      } else {
        delete base.options;
      }
      return base;
    };

    const payload = {
      id: editor.id,
      name: editor.name.trim(),
      description: editor.description.trim(),
      categoryIds: editor.categoryIds,
      generalFields: editor.generalFields.map(normalizeField),
      questionFields:
        editor.questionFields.length > 0
          ? editor.questionFields.map(normalizeField)
          : [
              {
                id: 'question',
                label: 'Question / Doubt',
                type: 'textarea',
                required: true,
                placeholder: 'Describe your doubt'
              }
            ]
    };

    const result = DoubtService.saveForm(payload);
    if (result.success) {
      showMessage({ type: 'success', text: 'Form saved successfully' });
      loadForms();
      resetEditor();
    } else {
      showMessage({ type: 'error', text: result.message });
    }
  };

  const handleDeleteForm = (formId) => {
    if (!window.confirm('Delete this doubt form?')) return;

    const result = DoubtService.deleteForm(formId);
    if (result.success) {
      showMessage({ type: 'success', text: 'Form deleted' });
      loadForms();
      if (selectedFormId === formId) {
        resetEditor();
      }
    } else {
      showMessage({ type: 'error', text: result.message });
    }
  };

  const handleFaqToggle = (categoryId, faqId, newStatus) => {
    const result = DoubtService.updateFaqEntry(categoryId, faqId, { active: newStatus });
    if (!result.success) {
      showMessage({ type: 'error', text: result.message });
    } else {
      loadFaqs(categoryId);
      showMessage({ type: 'success', text: 'FAQ updated' });
    }
  };

  const handleFaqDelete = (categoryId, faqId) => {
    if (!window.confirm('Remove this FAQ entry?')) return;
    const result = DoubtService.deleteFaqEntry(categoryId, faqId);
    if (!result.success) {
      showMessage({ type: 'error', text: result.message });
    } else {
      loadFaqs(categoryId);
      showMessage({ type: 'success', text: 'FAQ deleted' });
    }
  };

  const addGeneralField = () => {
    setEditor((prev) => ({
      ...prev,
      generalFields: [...prev.generalFields, emptyField()]
    }));
  };

  const addQuestionField = () => {
    setEditor((prev) => ({
      ...prev,
      questionFields: [...prev.questionFields, emptyField()]
    }));
  };

  const updateField = (section, index, key, value) => {
    setEditor((prev) => {
      const updated = [...prev[section]];
      updated[index] = {
        ...updated[index],
        [key]: value
      };
      return {
        ...prev,
        [section]: updated
      };
    });
  };

  const removeField = (section, index) => {
    setEditor((prev) => {
      const updated = prev[section].filter((_, idx) => idx !== index);
      return {
        ...prev,
        [section]: updated
      };
    });
  };

  const resolvedCategories = useMemo(() => {
    if (!categoriesList || categoriesList.length === 0) return [];
    return categoriesList.map((cat) => ({
      id: cat.id,
      name: cat.name || cat.title || 'Unnamed Category'
    }));
  }, [categoriesList]);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-2xl font-bold text-slate-900">Doubts & FAQs</h3>
        <p className="text-sm text-slate-600">
          Configure category-specific doubt forms and manage reusable FAQs answered by team leaders.
        </p>
      </div>

      {message && (
        <div
          className={`p-3 rounded-lg border flex items-center gap-2 text-sm ${
            message.type === 'success'
              ? 'bg-green-50 border-green-200 text-green-700'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          {message.type === 'success' ? <Save size={16} /> : <X size={16} />}
          <span>{message.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div className="p-4 border border-slate-200 rounded-xl bg-white shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-semibold text-slate-900 flex items-center gap-2">
                <Layers size={16} /> Available Forms
              </h4>
              <button
                onClick={resetEditor}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-sm border border-blue-200 text-blue-600 rounded-lg hover:bg-blue-50 transition"
              >
                <Plus size={16} /> New Form
              </button>
            </div>

            <div className="space-y-3">
              {forms.map((form) => (
                <div
                  key={form.id}
                  className={`p-3 rounded-lg border transition ${
                    selectedFormId === form.id
                      ? 'border-blue-300 bg-blue-50'
                      : 'border-slate-200 bg-slate-50 hover:border-blue-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{form.name}</p>
                      <p className="text-xs text-slate-500">
                        {form.categoryIds?.length || 0} categories •{' '}
                        {form.generalFields?.length || 0} general fields •{' '}
                        {form.questionFields?.length || 0} question fields
                      </p>
                    </div>
                    {form.id !== 'default' && (
                      <div className="flex items-center gap-2">
                        <button
                          className="p-1.5 text-blue-600 hover:bg-blue-100 rounded"
                          onClick={() => handleEditForm(form.id)}
                        >
                          <Edit2 size={16} />
                        </button>
                        <button
                          className="p-1.5 text-red-500 hover:bg-red-100 rounded"
                          onClick={() => handleDeleteForm(form.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 border border-slate-200 rounded-xl bg-white shadow-sm space-y-3">
            <h4 className="font-semibold text-slate-900">Category FAQs</h4>
            <select
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              value={faqCategoryId}
              onChange={(e) => setFaqCategoryId(e.target.value)}
            >
              <option value="">Select Category</option>
              {resolvedCategories.map((category) => (
                <option value={category.id} key={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <div className="space-y-3 max-h-64 overflow-y-auto">
              {faqCategoryId && faqs.length === 0 && (
                <p className="text-xs text-slate-500">No FAQs saved yet for this category.</p>
              )}
              {faqs.map((faq) => (
                <div key={faq.id} className="border border-slate-200 rounded-lg p-3 space-y-2">
                  <p className="text-sm font-semibold text-slate-800">{faq.question}</p>
                  <p className="text-xs text-slate-600">{faq.answer}</p>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Added on {new Date(faq.createdAt).toLocaleDateString()}</span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={faq.active !== false}
                          onChange={(e) =>
                            handleFaqToggle(faqCategoryId, faq.id, e.target.checked)
                          }
                        />
                        Active
                      </label>
                      <button
                        className="text-red-500 hover:text-red-600"
                        onClick={() => handleFaqDelete(faqCategoryId, faq.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 p-6 border border-slate-200 rounded-2xl bg-white shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-lg font-semibold text-slate-900">
                {selectedFormId ? 'Edit Doubt Form' : 'Create Doubt Form'}
              </h4>
              <p className="text-xs text-slate-500">
                Customize inputs shown to doers when they raise a doubt. Set at least one question field.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={resetEditor}
                className="px-4 py-2 text-sm border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Reset
              </button>
              <button
                onClick={handleSaveForm}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Save Form
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase text-slate-500 block mb-1">
                Form Name
              </label>
              <input
                type="text"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                value={editor.name}
                onChange={(e) => setEditor((prev) => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-semibold uppercase text-slate-500 block mb-1">
                Assigned Categories
              </label>
              <select
                multiple
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm h-28"
                value={editor.categoryIds}
                onChange={(e) =>
                  setEditor((prev) => ({
                    ...prev,
                    categoryIds: Array.from(e.target.selectedOptions).map((opt) => opt.value)
                  }))
                }
              >
                {resolvedCategories.map((category) => (
                  <option value={category.id} key={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-400 mt-1">
                Hold Ctrl/Command to select multiple categories.
              </p>
            </div>
            <div className="md:col-span-2">
              <label className="text-xs font-semibold uppercase text-slate-500 block mb-1">
                Description (optional)
              </label>
              <textarea
                rows={2}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                value={editor.description}
                onChange={(e) => setEditor((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Provide guidance for doers when filling this form"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h5 className="text-sm font-semibold text-slate-800">General Fields</h5>
              <button
                onClick={addGeneralField}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Plus size={14} /> Add Field
              </button>
            </div>

            {editor.generalFields.length === 0 && (
              <p className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg px-3 py-3">
                No additional fields are configured. Add fields to collect context such as steps taken, expected outcome, etc.
              </p>
            )}

            <div className="space-y-3">
              {editor.generalFields.map((field, index) => (
                <div key={field.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500 font-semibold">
                      Field #{index + 1}
                    </span>
                    <button
                      className="text-red-500 hover:text-red-600 text-xs"
                      onClick={() => removeField('generalFields', index)}
                    >
                      Remove
                    </button>
                  </div>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="Field label"
                    value={field.label}
                    onChange={(e) => updateField('generalFields', index, 'label', e.target.value)}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                      value={field.type}
                      onChange={(e) => updateField('generalFields', index, 'type', e.target.value)}
                    >
                      {FIELD_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={field.required || false}
                        onChange={(e) =>
                          updateField('generalFields', index, 'required', e.target.checked)
                        }
                      />
                      Required
                    </label>
                  </div>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="Placeholder (optional)"
                    value={field.placeholder || ''}
                    onChange={(e) =>
                      updateField('generalFields', index, 'placeholder', e.target.value)
                    }
                  />
                  {field.type === 'select' && (
                    <input
                      type="text"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                      placeholder="Options separated by commas"
                      value={
                        Array.isArray(field.options) ? field.options.join(', ') : field.options || ''
                      }
                      onChange={(e) => updateField('generalFields', index, 'options', e.target.value)}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h5 className="text-sm font-semibold text-slate-800">Question Fields</h5>
              <button
                onClick={addQuestionField}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <Plus size={14} /> Add Field
              </button>
            </div>

            <p className="text-xs text-slate-500">
              These fields appear for each question the doer submits. At least one question field is required.
            </p>

            <div className="space-y-3">
              {editor.questionFields.map((field, index) => (
                <div key={field.id} className="border border-slate-200 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-xs text-slate-500 font-semibold">
                      Question Field #{index + 1}
                    </span>
                    <button
                      className="text-red-500 hover:text-red-600 text-xs"
                      onClick={() => removeField('questionFields', index)}
                    >
                      Remove
                    </button>
                  </div>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="Field label"
                    value={field.label}
                    onChange={(e) =>
                      updateField('questionFields', index, 'label', e.target.value)
                    }
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      className="border border-slate-200 rounded-lg px-3 py-2 text-sm"
                      value={field.type}
                      onChange={(e) => updateField('questionFields', index, 'type', e.target.value)}
                    >
                      {FIELD_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={field.required || false}
                        onChange={(e) =>
                          updateField('questionFields', index, 'required', e.target.checked)
                        }
                      />
                      Required
                    </label>
                  </div>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                    placeholder="Placeholder (optional)"
                    value={field.placeholder || ''}
                    onChange={(e) =>
                      updateField('questionFields', index, 'placeholder', e.target.value)
                    }
                  />
                  {field.type === 'select' && (
                    <input
                      type="text"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                      placeholder="Options separated by commas"
                      value={
                        Array.isArray(field.options) ? field.options.join(', ') : field.options || ''
                      }
                      onChange={(e) =>
                        updateField('questionFields', index, 'options', e.target.value)
                      }
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DoubtAdminPanel;

