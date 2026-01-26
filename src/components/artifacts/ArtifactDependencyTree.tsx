import React, { useMemo, useState } from 'react';
import { Artifact } from '@/types/database';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ChevronRight, 
  ChevronDown, 
  Layers, 
  BookOpen, 
  TestTube,
  GitBranch,
  Network,
  List
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface TreeNode {
  artifact: Artifact;
  children: TreeNode[];
}

interface ArtifactDependencyTreeProps {
  artifacts: Artifact[];
}

function buildTree(artifacts: Artifact[]): TreeNode[] {
  const artifactMap = new Map<string, Artifact>();
  artifacts.forEach(a => artifactMap.set(a.id, a));

  // Find root nodes (epics - no parent)
  const roots: TreeNode[] = [];
  const childrenMap = new Map<string, TreeNode[]>();

  // First pass: create nodes and group by parent
  artifacts.forEach(artifact => {
    const node: TreeNode = { artifact, children: [] };
    
    if (!artifact.parent_id) {
      roots.push(node);
    } else {
      if (!childrenMap.has(artifact.parent_id)) {
        childrenMap.set(artifact.parent_id, []);
      }
      childrenMap.get(artifact.parent_id)!.push(node);
    }
  });

  // Second pass: attach children to parents
  function attachChildren(node: TreeNode): TreeNode {
    const children = childrenMap.get(node.artifact.id) || [];
    node.children = children.map(child => attachChildren(child));
    return node;
  }

  return roots.map(root => attachChildren(root));
}

function getArtifactIcon(type: string) {
  switch (type) {
    case 'epic':
      return Layers;
    case 'user_story':
      return BookOpen;
    case 'test_case':
      return TestTube;
    default:
      return Layers;
  }
}

function getArtifactColor(type: string) {
  switch (type) {
    case 'epic':
      return 'bg-primary/10 text-primary border-primary/20';
    case 'user_story':
      return 'bg-accent/10 text-accent border-accent/20';
    case 'test_case':
      return 'bg-success/10 text-success border-success/20';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

function getTypeBadgeVariant(type: string): 'default' | 'secondary' | 'outline' {
  switch (type) {
    case 'epic':
      return 'default';
    case 'user_story':
      return 'secondary';
    default:
      return 'outline';
  }
}

interface TreeNodeComponentProps {
  node: TreeNode;
  level: number;
  expandedNodes: Set<string>;
  onToggle: (id: string) => void;
}

function TreeNodeComponent({ node, level, expandedNodes, onToggle }: TreeNodeComponentProps) {
  const Icon = getArtifactIcon(node.artifact.type);
  const isExpanded = expandedNodes.has(node.artifact.id);
  const hasChildren = node.children.length > 0;
  const colorClass = getArtifactColor(node.artifact.type);

  return (
    <div className="select-none">
      <div
        className={cn(
          'flex items-center gap-2 py-2 px-3 rounded-lg transition-colors cursor-pointer hover:bg-muted/50',
          level > 0 && 'ml-6 border-l-2 border-border'
        )}
        onClick={() => hasChildren && onToggle(node.artifact.id)}
      >
        {/* Expand/collapse button */}
        <div className="w-5 h-5 flex items-center justify-center">
          {hasChildren ? (
            isExpanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )
          ) : (
            <div className="w-4 h-4" />
          )}
        </div>

        {/* Icon */}
        <div className={cn('p-1.5 rounded-md', colorClass)}>
          <Icon className="h-3.5 w-3.5" />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm truncate">{node.artifact.title}</span>
            <Badge variant={getTypeBadgeVariant(node.artifact.type)} className="text-xs capitalize shrink-0">
              {node.artifact.type.replace('_', ' ')}
            </Badge>
          </div>
          {node.artifact.description && (
            <p className="text-xs text-muted-foreground truncate mt-0.5">
              {node.artifact.description}
            </p>
          )}
        </div>

        {/* Children count */}
        {hasChildren && (
          <Badge variant="outline" className="text-xs shrink-0">
            {node.children.length}
          </Badge>
        )}
      </div>

      {/* Children */}
      {isExpanded && hasChildren && (
        <div className="mt-1">
          {node.children.map(child => (
            <TreeNodeComponent
              key={child.artifact.id}
              node={child}
              level={level + 1}
              expandedNodes={expandedNodes}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface GraphNodeProps {
  node: TreeNode;
  artifacts: Artifact[];
}

function GraphNode({ node, artifacts }: GraphNodeProps) {
  const Icon = getArtifactIcon(node.artifact.type);
  const colorClass = getArtifactColor(node.artifact.type);

  return (
    <div className="flex flex-col items-center">
      <div className={cn(
        'p-3 rounded-xl border-2 shadow-sm min-w-[140px] text-center',
        colorClass
      )}>
        <div className="flex items-center justify-center gap-2 mb-1">
          <Icon className="h-4 w-4" />
          <span className="text-xs font-medium capitalize">
            {node.artifact.type.replace('_', ' ')}
          </span>
        </div>
        <p className="text-sm font-semibold line-clamp-2">{node.artifact.title}</p>
      </div>

      {/* Children */}
      {node.children.length > 0 && (
        <>
          {/* Connector line down */}
          <div className="w-px h-6 bg-border" />
          
          {/* Children container */}
          <div className="flex gap-4 relative">
            {/* Horizontal line connecting children */}
            {node.children.length > 1 && (
              <div className="absolute top-0 left-1/2 -translate-x-1/2 h-px bg-border" 
                   style={{ width: `calc(100% - 140px)` }} />
            )}
            
            {node.children.map((child, index) => (
              <div key={child.artifact.id} className="flex flex-col items-center">
                {/* Vertical connector to child */}
                <div className="w-px h-6 bg-border" />
                <GraphNode node={child} artifacts={artifacts} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function ArtifactDependencyTree({ artifacts }: ArtifactDependencyTreeProps) {
  const [viewMode, setViewMode] = useState<'tree' | 'graph'>('tree');
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

  const tree = useMemo(() => buildTree(artifacts), [artifacts]);

  const handleToggle = (id: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expandAll = () => {
    const allIds = new Set(artifacts.map(a => a.id));
    setExpandedNodes(allIds);
  };

  const collapseAll = () => {
    setExpandedNodes(new Set());
  };

  if (artifacts.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <GitBranch className="h-8 w-8 text-muted-foreground mb-4" />
          <h3 className="font-semibold mb-2">No dependencies to visualize</h3>
          <p className="text-muted-foreground text-sm">
            Generate artifacts to see the dependency tree.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-primary" />
            Dependency Visualization
          </CardTitle>
          
          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex rounded-lg border bg-muted p-1">
              <Button
                variant={viewMode === 'tree' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 gap-1.5"
                onClick={() => setViewMode('tree')}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline text-xs">Tree</span>
              </Button>
              <Button
                variant={viewMode === 'graph' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2.5 gap-1.5"
                onClick={() => setViewMode('graph')}
              >
                <Network className="h-3.5 w-3.5" />
                <span className="hidden sm:inline text-xs">Graph</span>
              </Button>
            </div>

            {viewMode === 'tree' && (
              <div className="flex gap-1">
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={expandAll}>
                  Expand
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={collapseAll}>
                  Collapse
                </Button>
              </div>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {viewMode === 'tree' ? (
          <div className="space-y-1">
            {tree.map(node => (
              <TreeNodeComponent
                key={node.artifact.id}
                node={node}
                level={0}
                expandedNodes={expandedNodes}
                onToggle={handleToggle}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-8 justify-center min-w-max py-4">
              {tree.map(node => (
                <GraphNode key={node.artifact.id} node={node} artifacts={artifacts} />
              ))}
            </div>
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap gap-4 mt-6 pt-4 border-t">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="p-1.5 rounded-md bg-primary/10">
              <Layers className="h-3 w-3 text-primary" />
            </div>
            <span>Epic</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="p-1.5 rounded-md bg-accent/10">
              <BookOpen className="h-3 w-3 text-accent" />
            </div>
            <span>User Story</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="p-1.5 rounded-md bg-success/10">
              <TestTube className="h-3 w-3 text-success" />
            </div>
            <span>Test Case</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
