"""Independent finite arithmetic checks; never a proof of infinite domains."""
from itertools import product
from fractions import Fraction as Q
from pathlib import Path
import json

real_count = 0
for values in product(range(-2, 3), repeat=6):
    a, b = values[:3], values[3:]
    A, B = sum(x*x for x in a), sum(y*y for y in b)
    C = sum(x*y for x, y in zip(a, b))
    assert C*C <= A*B
    # Verify the complete equality criterion, including zero vectors.
    minors_zero = all(a[i]*b[j] == a[j]*b[i] for i in range(3) for j in range(3))
    assert (C*C == A*B) == minors_zero
    real_count += 1

gaussian = [complex(x, y) for x, y in product(range(-1, 2), repeat=2)]
complex_count = 0
norm2 = lambda z: int(z.real)**2 + int(z.imag)**2
for a0, a1, b0, b1 in product(gaussian, repeat=4):
    # All intermediates are tiny Gaussian integers, exactly representable.
    mixed = a0*b0 + a1*b1
    assert norm2(mixed) <= (norm2(a0)+norm2(a1))*(norm2(b0)+norm2(b1))
    complex_count += 1

assert sum(x*y for x,y in zip([1,2],[3,4])) == 11
assert sum([1,2])*sum([3,4]) == 21
mean = lambda a: sum(map(Q, a))/len(a)
assert mean([1,9]) == 5 > mean([1,3])*mean([1,3]) == 4
assert mean([3,3]) == 3 < mean([1,3])*mean([3,1]) == 4
# Integral counterexample: sqrt(1/4)=1/2 > 1/4.
assert Q(1,2)**2 == Q(1,4) and Q(1,2) > Q(1,4)

power_count = 0
for a in product(range(4), repeat=3):
    # r=1,s=2: sqrt(sum a_i²) <= sum a_i, checked without floating roots.
    assert sum(x*x for x in a) <= sum(a)**2
    if sum(a):
        c = [Q(x, sum(a)) for x in a]
        assert sum(c) == 1 and sum(x*x for x in c) <= 1
    power_count += 1

result = dict(status='passed',evidence='FINITE',realCauchyCases=real_count,
              gaussianCauchyCases=complex_count,nonnegativePowerCases=power_count,
              examples=['11 versus 21','5>4 and 3<4','integral 1/2>1/4'],
              limitation='Finite exact checks only; no proof of all real, complex, series or integral instances.')
Path(__file__).with_name('finite-validation.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
print(json.dumps(result,indent=2))
