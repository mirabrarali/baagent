import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useProject } from '@/hooks/useProjects';
import { useEstimates } from '@/hooks/useEstimates';
import { useArtifacts } from '@/hooks/useArtifacts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Calculator,
  Plus,
  Trash2,
  DollarSign,
  Clock,
  TrendingUp,
  Loader2,
} from 'lucide-react';
import { Estimate, ResourceRate } from '@/types/database';

export default function EstimatesPage() {
  const { projectId } = useParams();
  const { data: project } = useProject(projectId);
  const {
    estimates,
    resourceRates,
    totalHours,
    totalCost,
    createEstimate,
    updateEstimate,
    deleteEstimate,
    saveResourceRate,
    deleteResourceRate,
    isLoading,
  } = useEstimates(projectId);
  const { artifacts } = useArtifacts(projectId);

  const [showAddEstimate, setShowAddEstimate] = useState(false);
  const [showAddRate, setShowAddRate] = useState(false);
  const [estimateToDelete, setEstimateToDelete] = useState<Estimate | null>(null);
  const [newEstimate, setNewEstimate] = useState({
    feature_name: '',
    effort_hours: '',
    hourly_rate: '',
    notes: '',
  });
  const [newRate, setNewRate] = useState({
    resource_type: '',
    hourly_rate: '',
  });

  const handleAddEstimate = async () => {
    await createEstimate.mutateAsync({
      feature_name: newEstimate.feature_name,
      effort_hours: parseFloat(newEstimate.effort_hours) || 0,
      hourly_rate: parseFloat(newEstimate.hourly_rate) || resourceRates[0]?.hourly_rate || 0,
      notes: newEstimate.notes,
    });
    setNewEstimate({ feature_name: '', effort_hours: '', hourly_rate: '', notes: '' });
    setShowAddEstimate(false);
  };

  const handleAddRate = async () => {
    await saveResourceRate.mutateAsync({
      resource_type: newRate.resource_type,
      hourly_rate: parseFloat(newRate.hourly_rate) || 0,
    });
    setNewRate({ resource_type: '', hourly_rate: '' });
    setShowAddRate(false);
  };

  const handleDeleteEstimate = async () => {
    if (estimateToDelete) {
      await deleteEstimate.mutateAsync(estimateToDelete.id);
      setEstimateToDelete(null);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  // Calculate timeline (assuming 8 hours/day, 5 days/week)
  const estimatedWeeks = Math.ceil(totalHours / 40);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Estimates & Budget</h1>
          <p className="text-muted-foreground">
            Track effort and cost estimates for {project?.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Dialog open={showAddRate} onOpenChange={setShowAddRate}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Plus className="mr-2 h-4 w-4" />
                Add Rate
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Resource Rate</DialogTitle>
                <DialogDescription>
                  Define hourly rates for different resource types.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Resource Type</Label>
                  <Input
                    placeholder="e.g., Senior Developer"
                    value={newRate.resource_type}
                    onChange={(e) => setNewRate((prev) => ({ ...prev, resource_type: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Hourly Rate ($)</Label>
                  <Input
                    type="number"
                    placeholder="150"
                    value={newRate.hourly_rate}
                    onChange={(e) => setNewRate((prev) => ({ ...prev, hourly_rate: e.target.value }))}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowAddRate(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAddRate} disabled={!newRate.resource_type}>
                  Add Rate
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={showAddEstimate} onOpenChange={setShowAddEstimate}>
            <DialogTrigger asChild>
              <Button className="gradient-primary text-primary-foreground">
                <Plus className="mr-2 h-4 w-4" />
                Add Estimate
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Estimate</DialogTitle>
                <DialogDescription>
                  Add effort and cost estimate for a feature.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Feature Name</Label>
                  <Input
                    placeholder="e.g., User Authentication"
                    value={newEstimate.feature_name}
                    onChange={(e) => setNewEstimate((prev) => ({ ...prev, feature_name: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Effort (hours)</Label>
                    <Input
                      type="number"
                      placeholder="40"
                      value={newEstimate.effort_hours}
                      onChange={(e) => setNewEstimate((prev) => ({ ...prev, effort_hours: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Hourly Rate ($)</Label>
                    <Input
                      type="number"
                      placeholder="150"
                      value={newEstimate.hourly_rate}
                      onChange={(e) => setNewEstimate((prev) => ({ ...prev, hourly_rate: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Notes (optional)</Label>
                  <Input
                    placeholder="Additional context..."
                    value={newEstimate.notes}
                    onChange={(e) => setNewEstimate((prev) => ({ ...prev, notes: e.target.value }))}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowAddEstimate(false)}>
                  Cancel
                </Button>
                <Button onClick={handleAddEstimate} disabled={!newEstimate.feature_name}>
                  Add Estimate
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="p-3 rounded-xl bg-primary/10">
              <Clock className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Hours</p>
              <p className="text-2xl font-bold">{totalHours.toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="p-3 rounded-xl bg-success/10">
              <DollarSign className="h-6 w-6 text-success" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Cost</p>
              <p className="text-2xl font-bold">{formatCurrency(totalCost)}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <div className="p-3 rounded-xl bg-accent/10">
              <TrendingUp className="h-6 w-6 text-accent" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Timeline</p>
              <p className="text-2xl font-bold">~{estimatedWeeks} weeks</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Resource Rates */}
      {resourceRates.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Resource Rates</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {resourceRates.map((rate) => (
                <div
                  key={rate.id}
                  className="flex items-center gap-2 px-3 py-2 bg-muted rounded-lg"
                >
                  <span className="font-medium">{rate.resource_type}</span>
                  <span className="text-muted-foreground">
                    ${Number(rate.hourly_rate).toFixed(0)}/hr
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-destructive"
                    onClick={() => deleteResourceRate.mutateAsync(rate.id)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Estimates Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Feature Estimates</CardTitle>
          <CardDescription>
            {estimates.length} feature{estimates.length !== 1 ? 's' : ''} estimated
          </CardDescription>
        </CardHeader>
        <CardContent>
          {estimates.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Feature</TableHead>
                  <TableHead className="text-right">Hours</TableHead>
                  <TableHead className="text-right">Rate</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {estimates.map((estimate) => {
                  const cost = Number(estimate.effort_hours) * Number(estimate.hourly_rate);
                  return (
                    <TableRow key={estimate.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{estimate.feature_name}</p>
                          {estimate.notes && (
                            <p className="text-xs text-muted-foreground">{estimate.notes}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{Number(estimate.effort_hours).toLocaleString()}</TableCell>
                      <TableCell className="text-right">${Number(estimate.hourly_rate).toFixed(0)}/hr</TableCell>
                      <TableCell className="text-right font-medium">{formatCurrency(cost)}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => setEstimateToDelete(estimate)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                <TableRow className="bg-muted/50 font-medium">
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right">{totalHours.toLocaleString()}</TableCell>
                  <TableCell className="text-right">-</TableCell>
                  <TableCell className="text-right">{formatCurrency(totalCost)}</TableCell>
                  <TableCell></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Calculator className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No estimates added yet</p>
              <p className="text-sm">Add your first estimate to start tracking costs.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={!!estimateToDelete} onOpenChange={() => setEstimateToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete estimate?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the estimate for "{estimateToDelete?.feature_name}".
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteEstimate}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
