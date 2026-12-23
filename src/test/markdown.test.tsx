import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { renderMarkdown, toggleChecklistItem, checklistProgress, markdownToPlainText } from '@/utils/markdown';
import { MarkdownContent } from '@/components/common/MarkdownContent';
import { MarkdownField } from '@/components/common/MarkdownField';
import React, { useState } from 'react';

const sample = '# Plano\n\n- [x] Escrever testes\n- [ ] Abrir PR\n- item comum\n\n```\n- [ ] dentro do código\n```\n\n1. [ ] numerado';

describe('markdown utils', () => {
  it('renderiza markdown básico e checklists numerados', () => {
    const html = renderMarkdown(sample);
    expect(html).toContain('<h1');
    expect(html).toContain('data-task-index="0"');
    expect(html).toContain('data-task-index="1"');
    expect(html).toContain('data-task-index="2"');
    expect(html).not.toContain('data-task-index="3"');
    expect(html.match(/checked/g)?.length).toBe(1);
  });

  it('remove HTML perigoso', () => {
    const html = renderMarkdown('<script>alert(1)</script><img src=x onerror="alert(2)"><a href="javascript:alert(3)">x</a> [link](https://exemplo.com)');
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/onerror/i);
    expect(html).not.toMatch(/javascript:/i);
    expect(html).toContain('rel="noopener noreferrer nofollow"');
    expect(html).toContain('target="_blank"');
  });

  it('conta progresso ignorando blocos de código', () => {
    expect(checklistProgress(sample)).toEqual({ done: 1, total: 3 });
    expect(checklistProgress('sem checklist')).toEqual({ done: 0, total: 0 });
  });

  it('alterna o item certo sem tocar no código cercado', () => {
    const next = toggleChecklistItem(sample, 1);
    expect(next).toContain('- [x] Abrir PR');
    expect(next).toContain('- [ ] dentro do código');
    expect(toggleChecklistItem(next, 1)).toBe(sample);
    expect(toggleChecklistItem(sample, 2)).toContain('1. [x] numerado');
  });

  it('gera texto puro para prévias', () => {
    expect(markdownToPlainText('## Título\n- [ ] **fazer** [link](http://x.y)')).toBe('Título fazer link');
  });
});

describe('componentes', () => {
  it('marca o checkbox clicado e devolve o texto atualizado', () => {
    const onChange = vi.fn();
    const { container } = render(<MarkdownContent text={'- [ ] a\n- [ ] b'} onChange={onChange} />);
    const boxes = container.querySelectorAll('input[type=checkbox]');
    expect(boxes).toHaveLength(2);
    fireEvent.click(boxes[1]);
    expect(onChange).toHaveBeenCalledWith('- [ ] a\n- [x] b');
  });

  it('somente leitura não altera', () => {
    const { container } = render(<MarkdownContent text={'- [ ] a'} />);
    fireEvent.click(container.querySelector('input[type=checkbox]')!);
    expect(container.querySelector('input[type=checkbox]')).toBeTruthy();
  });

  it('MarkdownField alterna entre escrever e visualizar e persiste o checklist', () => {
    const Host = () => {
      const [v, setV] = useState('- [ ] item');
      return <><MarkdownField id="f" value={v} onChange={setV} /><output data-testid="val">{v}</output></>;
    };
    const { container } = render(<Host />);
    fireEvent.click(screen.getByRole('tab', { name: 'Visualizar' }));
    fireEvent.click(container.querySelector('input[type=checkbox]')!);
    expect(screen.getByTestId('val').textContent).toBe('- [x] item');
    fireEvent.click(screen.getByRole('tab', { name: 'Escrever' }));
    expect((container.querySelector('#f') as HTMLTextAreaElement).value).toBe('- [x] item');
  });
});
