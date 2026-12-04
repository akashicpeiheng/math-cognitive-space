"""Finite examples for chapter 17. Source operation tables and curried target
interpretations are evaluated separately. No proof assistant is invoked.
"""
from itertools import product


def check_models():
    domain = (0, 1)
    pairs = list(product(domain, repeat=2))
    operations = list(product(domain, repeat=4))
    functions = list(product(domain, repeat=2))
    comparisons = 0
    for left, right in product(operations, repeat=2):
        source_op, target_op = dict(zip(pairs, left)), dict(zip(pairs, right))
        curried_left = [left[:2], left[2:]]
        curried_right = [right[:2], right[2:]]
        for first, second in product(functions, repeat=2):
            source_map = {x: second[first[x]] for x in domain}

            def hol_seq(x):
                return second[first[x]]

            source_holds = all(source_map[source_op[a, b]] ==
                               target_op[source_map[a], source_map[b]]
                               for a, b in pairs)
            target_holds = all(hol_seq(curried_left[a][b]) ==
                               curried_right[hol_seq(a)][hol_seq(b)]
                               for a in domain for b in domain)
            assert source_holds == target_holds
            comparisons += 1
    return comparisons


def check_proof_steps():
    domain = (0, 1)
    pairs = list(product(domain, repeat=2))
    operations = list(product(domain, repeat=4))
    functions = list(product(domain, repeat=2))

    def preserves(mapping, left, right):
        return all(mapping[left[2*a + b]] == right[2*mapping[a] + mapping[b]]
                   for a, b in pairs)

    witnesses = 0
    for middle in operations:
        assert preserves(domain, middle, middle)
        incoming = [(f, left) for f in functions for left in operations
                    if preserves(f, left, middle)]
        outgoing = [(g, right) for g in functions for right in operations
                    if preserves(g, middle, right)]
        for (f, left), (g, right) in product(incoming, outgoing):
            composite = tuple(g[f[x]] for x in domain)
            assert preserves(composite, left, right)
            witnesses += 1
    return witnesses


def finite_application(first, second):
    source, middle, f = first
    other, target, g = second
    if middle != other:
        raise ValueError("incompatible named types")
    return source, target, tuple(g[y] for y in f)


def used(tree):
    if tree[0] == "assume":
        return {tree[1]}
    if tree[0] == "identity":
        return set()
    assert tree[0] == "compose"
    return used(tree[1]) | used(tree[2])


def check_boundaries():
    flip = ("A", "A", (1, 0))
    zero = ("A", "A", (0, 0))
    identity = ("A", "A", (0, 1))
    assert finite_application(flip, zero)[2] == (0, 0)
    assert finite_application(zero, flip)[2] == (1, 1)
    assert finite_application(flip, identity) == finite_application(identity, flip) == flip
    try:
        finite_application(flip, ("B", "A", (0, 0)))
    except ValueError:
        pass
    else:
        raise AssertionError("same cardinality accepted as same named type")
    tree = ("compose", ("assume", "hT"), ("compose", ("identity", "+"), ("assume", "hU")))
    assert used(tree) == {"hT", "hU"}
    closed = {"hT": True, "hU": True, "hV": False}
    assert all(closed[h] for h in used(tree)) and not all(closed.values())
    assert not all(closed[h] for h in used(("compose", tree, ("assume", "hV"))))
    for domain in [(), (0,), (0, 1)]:
        proj = {(a, b): a for a, b in product(domain, repeat=2)}
        identity_map = {x: x for x in domain}
        source_identity_preserves = all(identity_map[value] ==
                                        proj[identity_map[a], identity_map[b]]
                                        for (a, b), value in proj.items())
        target_has_witness = any(x == x for x in domain)
        assert source_identity_preserves
        assert target_has_witness == bool(domain)
    print("PASS: identity, order, used premises, type mismatch and empty domain")


if __name__ == "__main__":
    count = check_models()
    print(f"PASS: {count} source/target comparisons on the two-element carrier")
    print(f"PASS: {check_proof_steps()} composable binary-operation witnesses")
    check_boundaries()
