<?php

declare(strict_types=1);

namespace Igniter\Local\Database\Factories;

use Igniter\Flame\Database\Factories\Factory;
use Igniter\Local\Models\LocationArea;
use Override;

class LocationAreaFactory extends Factory
{
    protected $model = LocationArea::class;

    #[Override]
    public function definition(): array
    {
        $data = [
            'name' => fake()->sentence(2),
            'type' => fake()->randomElement(['address', 'circle', 'polygon']),
            'color' => fake()->hexColor(),
            'is_default' => fake()->boolean(),
        ];
        if($data['type'] !== 'address') {
            $data['boundaries'] = [
                'circle' => json_encode([
                    'lat' => fake()->latitude(),
                    'lng' => fake()->longitude(),
                    'radius' => fake()->numberBetween(1, 100),
                ]),
                'polygon' => '}a}~HpewHhf@??l_Aif@?',
                'vertices' => json_encode([
                    [
                        'lat' => fake()->latitude(),
                        'lng' => fake()->longitude(),
                    ],
                    [
                        'lat' => fake()->latitude(),
                        'lng' => fake()->longitude(),
                    ],
                ]),
            ];
        }

        return $data;
    }
}
