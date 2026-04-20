// System B — Predicate-Based — OBDD (Ordered Binary Decision Diagram)
// Constructs reduced OBDDs for age and location predicates.

import type { OBDDNode } from '../../shared/types.js';

// Terminal node IDs
export const TERMINAL_FALSE_ID = -1;
export const TERMINAL_TRUE_ID = -2;

// Bit-width constants for the combined age+location OBDD
export const AGE_BITS = 8;
export const LOCATION_BITS = 16;
export const TOTAL_BITS = AGE_BITS + LOCATION_BITS;

// Build an OBDD for "value >= threshold" on an n-bit unsigned integer.
// Checks bits from MSB (level 0) to LSB (level n-1).
// Produces a reduced OBDD with at most n+2 nodes.
export function buildGreaterEqOBDD(threshold: number, numBits: number): OBDDNode[] {
  const nodes: OBDDNode[] = [];
  let nodeId = 0;

  const termFalse: OBDDNode = {
    id: TERMINAL_FALSE_ID,
    level: numBits,
    lowChild: TERMINAL_FALSE_ID,
    highChild: TERMINAL_FALSE_ID,
    isTerminal: true,
    terminalValue: false,
  };

  const termTrue: OBDDNode = {
    id: TERMINAL_TRUE_ID,
    level: numBits,
    lowChild: TERMINAL_TRUE_ID,
    highChild: TERMINAL_TRUE_ID,
    isTerminal: true,
    terminalValue: true,
  };

  nodes.push(termFalse, termTrue);

  const levelNodes: OBDDNode[] = new Array(numBits);

  for (let level = numBits - 1; level >= 0; level--) {
    const bit = (threshold >> (numBits - 1 - level)) & 1;

    const continueChild =
      level === numBits - 1
        ? TERMINAL_TRUE_ID
        : levelNodes[level + 1].id;

    const id = nodeId++;

    if (bit === 0) {
      levelNodes[level] = {
        id,
        level,
        lowChild: continueChild,
        highChild: TERMINAL_TRUE_ID,
        isTerminal: false,
      };
    } else {
      levelNodes[level] = {
        id,
        level,
        lowChild: TERMINAL_FALSE_ID,
        highChild: continueChild,
        isTerminal: false,
      };
    }

    nodes.push(levelNodes[level]);
  }

  return nodes;
}

/**
 * Build an OBDD for "value === target" on an n-bit unsigned integer.
 */
export function buildEqualityOBDD(target: number, numBits: number): OBDDNode[] {
  const nodes: OBDDNode[] = [];
  let nodeId = 100;

  const termFalse: OBDDNode = {
    id: TERMINAL_FALSE_ID,
    level: numBits,
    lowChild: TERMINAL_FALSE_ID,
    highChild: TERMINAL_FALSE_ID,
    isTerminal: true,
    terminalValue: false,
  };

  const termTrue: OBDDNode = {
    id: TERMINAL_TRUE_ID,
    level: numBits,
    lowChild: TERMINAL_TRUE_ID,
    highChild: TERMINAL_TRUE_ID,
    isTerminal: true,
    terminalValue: true,
  };

  nodes.push(termFalse, termTrue);

  const levelNodes: OBDDNode[] = new Array(numBits);

  for (let level = numBits - 1; level >= 0; level--) {
    const bit = (target >> (numBits - 1 - level)) & 1;
    const continueChild =
      level === numBits - 1
        ? TERMINAL_TRUE_ID
        : levelNodes[level + 1].id;

    const id = nodeId++;

    if (bit === 0) {
      levelNodes[level] = {
        id,
        level,
        lowChild: continueChild,
        highChild: TERMINAL_FALSE_ID,
        isTerminal: false,
      };
    } else {
      levelNodes[level] = {
        id,
        level,
        lowChild: TERMINAL_FALSE_ID,
        highChild: continueChild,
        isTerminal: false,
      };
    }

    nodes.push(levelNodes[level]);
  }

  return nodes;
}

/**
 * Build a combined OBDD for the conjunction:
 *   (age >= ageThreshold) AND (location === locationTarget)
 *
 * Levels 0..(ageBits-1) check age bits (MSB → LSB).
 * Levels ageBits..(ageBits+locationBits-1) check location bits (MSB → LSB).
 * Age-TRUE edges feed into the location sub-diagram instead of a terminal.
 *
 * Combined input = (age << locationBits) | locationInt.
 */
export function buildCombinedOBDD(
  ageThreshold: number,
  locationTarget: number,
  ageBits: number = AGE_BITS,
  locationBits: number = LOCATION_BITS
): OBDDNode[] {
  const totalBits = ageBits + locationBits;
  const nodes: OBDDNode[] = [];
  let nodeId = 0;

  const termFalse: OBDDNode = {
    id: TERMINAL_FALSE_ID,
    level: totalBits,
    lowChild: TERMINAL_FALSE_ID,
    highChild: TERMINAL_FALSE_ID,
    isTerminal: true,
    terminalValue: false,
  };

  const termTrue: OBDDNode = {
    id: TERMINAL_TRUE_ID,
    level: totalBits,
    lowChild: TERMINAL_TRUE_ID,
    highChild: TERMINAL_TRUE_ID,
    isTerminal: true,
    terminalValue: true,
  };

  nodes.push(termFalse, termTrue);

  // ── Location equality sub-OBDD (levels ageBits .. totalBits-1) ──
  const locNodes: OBDDNode[] = new Array(locationBits);

  for (let i = locationBits - 1; i >= 0; i--) {
    const level = ageBits + i;
    const bit = (locationTarget >> (locationBits - 1 - i)) & 1;
    const continueChild =
      i === locationBits - 1
        ? TERMINAL_TRUE_ID
        : locNodes[i + 1].id;

    const id = nodeId++;

    if (bit === 0) {
      locNodes[i] = {
        id,
        level,
        lowChild: continueChild,
        highChild: TERMINAL_FALSE_ID,
        isTerminal: false,
      };
    } else {
      locNodes[i] = {
        id,
        level,
        lowChild: TERMINAL_FALSE_ID,
        highChild: continueChild,
        isTerminal: false,
      };
    }

    nodes.push(locNodes[i]);
  }

  const locRootId = locNodes[0].id;

  // ── Age >= threshold sub-OBDD (levels 0 .. ageBits-1) ──
  // TRUE edges redirect to location sub-OBDD root instead of terminal TRUE.
  const ageNodes: OBDDNode[] = new Array(ageBits);

  for (let level = ageBits - 1; level >= 0; level--) {
    const bit = (ageThreshold >> (ageBits - 1 - level)) & 1;
    const continueChild =
      level === ageBits - 1
        ? locRootId
        : ageNodes[level + 1].id;

    const id = nodeId++;

    if (bit === 0) {
      ageNodes[level] = {
        id,
        level,
        lowChild: continueChild,
        highChild: locRootId,
        isTerminal: false,
      };
    } else {
      ageNodes[level] = {
        id,
        level,
        lowChild: TERMINAL_FALSE_ID,
        highChild: continueChild,
        isTerminal: false,
      };
    }

    nodes.push(ageNodes[level]);
  }

  return nodes;
}

/** Evaluate an OBDD for a given input value. Returns the terminal value. */
export function evaluateOBDD(nodes: OBDDNode[], rootId: number, input: number, numBits: number): boolean {
  const nodeMap = new Map<number, OBDDNode>();
  for (const n of nodes) {
    nodeMap.set(n.id, n);
  }

  let currentId = rootId;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const node = nodeMap.get(currentId);
    if (!node) throw new Error(`OBDD node ${currentId} not found`);

    if (node.isTerminal) {
      return node.terminalValue!;
    }

    const bit = (input >> (numBits - 1 - node.level)) & 1;
    currentId = bit === 0 ? node.lowChild : node.highChild;
  }
}

/** Get the root node ID (non-terminal node at level 0). */
export function getRootId(nodes: OBDDNode[]): number {
  const root = nodes.find(n => !n.isTerminal && n.level === 0);
  if (!root) throw new Error('No root node found in OBDD');
  return root.id;
}

/** Trace the path through the OBDD for a given input. */
export function tracePath(
  nodes: OBDDNode[],
  rootId: number,
  input: number,
  numBits: number
): { nodeIds: number[]; bits: number[]; terminalValue: boolean } {
  const nodeMap = new Map<number, OBDDNode>();
  for (const n of nodes) {
    nodeMap.set(n.id, n);
  }

  const nodeIds: number[] = [];
  const bits: number[] = [];
  let currentId = rootId;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const node = nodeMap.get(currentId);
    if (!node) throw new Error(`OBDD node ${currentId} not found`);

    nodeIds.push(currentId);

    if (node.isTerminal) {
      return { nodeIds, bits, terminalValue: node.terminalValue! };
    }

    const bit = (input >> (numBits - 1 - node.level)) & 1;
    bits.push(bit);
    currentId = bit === 0 ? node.lowChild : node.highChild;
  }
}
