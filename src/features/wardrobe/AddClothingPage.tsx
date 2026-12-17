import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Save, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/common/Button';
import { Field, Input, Select, Textarea, Chip } from '@/components/forms/Field';
import { ImageUpload } from '@/components/forms/ImageUpload';
import { Card } from '@/components/common/Card';
import { useToast } from '@/contexts/ToastContext';
import { clothingItemSchema, type ClothingItemValues } from '@/lib/validation';
import { wardrobeService } from '@/services/wardrobe.service';
import { queryKeys } from '@/lib/query-keys';
import { CLOTHING_CATEGORIES, COLOR_FAMILIES, CONDITIONS, PATTERNS, STYLE_TAGS } from '@/types';

export default function AddClothingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { success, error: toastError } = useToast();
  const [styleTags, setStyleTags] = useState<string[]>(['Minimal']);

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<ClothingItemValues>({
    resolver: zodResolver(clothingItemSchema),
    defaultValues: {
      name: '',
      category: 'Shirts',
      color: '',
      colorFamily: 'Neutral',
      pattern: 'Solid',
      style: ['Minimal'],
      material: '',
      condition: 'Good',
      brand: '',
      size: '',
      notes: '',
      imageUrl: '',
    },
  });

  const mutation = useMutation({
    mutationFn: async (values: ClothingItemValues) =>
      wardrobeService.create({
        ...values,
        style: styleTags as ClothingItemValues['style'],
        imageUrl: values.imageUrl,
        analysis: null,
      }),
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.wardrobe.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sustainability.all });
      success('Item added', `${item.name} is now in your wardrobe.`);
      navigate(`/app/wardrobe/${item.id}`);
    },
    onError: () => toastError('Could not add the item', 'Please check your details and try again.'),
  });

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        breadcrumbs={[
          { label: 'ReWear', to: '/app' },
          { label: 'My Wardrobe', to: '/app/wardrobe' },
          { label: 'Add item' },
        ]}
        title="Add a clothing item"
        description="Catalogue a garment manually. Want a lifecycle recommendation too? Use the analyzer instead."
        actions={
          <Button variant="ghost" size="md" onClick={() => navigate('/app/wardrobe')}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to wardrobe
          </Button>
        }
      />

      <form onSubmit={handleSubmit((values) => mutation.mutate(values))} noValidate>
        <div className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <Card className="p-4 sm:p-5">
            <Controller
              control={control}
              name="imageUrl"
              render={({ field }) => (
                <ImageUpload
                  value={field.value || null}
                  onChange={(url) => field.onChange(url ?? '')}
                  error={errors.imageUrl?.message}
                  hint="A single clear photo. Flat lays or hanger shots work best."
                />
              )}
            />
            <div className="mt-4 rounded-xl border border-forest-200 bg-forest-50 p-3">
              <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-forest-800">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Want an analysis as well?
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                The analyzer can identify category, colour, pattern, condition and a recommended
                lifecycle action, then save the item here for you.
              </p>
              <Button
                type="button"
                variant="subtle"
                size="sm"
                className="mt-2.5"
                onClick={() => navigate('/app/analyzer')}
              >
                Open the analyzer
              </Button>
            </div>
          </Card>

          <Card className="p-4 sm:p-5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Field label="Item name" htmlFor="name" required error={errors.name?.message} className="sm:col-span-2">
                <Input id="name" placeholder="e.g. White Oxford Shirt" invalid={Boolean(errors.name)} {...register('name')} />
              </Field>

              <Field label="Category" htmlFor="category" required error={errors.category?.message}>
                <Select id="category" invalid={Boolean(errors.category)} {...register('category')}>
                  {CLOTHING_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Condition" htmlFor="condition" required error={errors.condition?.message}>
                <Select id="condition" invalid={Boolean(errors.condition)} {...register('condition')}>
                  {CONDITIONS.map((condition) => (
                    <option key={condition} value={condition}>
                      {condition}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Colour" htmlFor="color" required error={errors.color?.message}>
                <Input id="color" placeholder="e.g. Optic white" invalid={Boolean(errors.color)} {...register('color')} />
              </Field>

              <Field label="Colour family" htmlFor="colorFamily" required error={errors.colorFamily?.message}>
                <Select id="colorFamily" invalid={Boolean(errors.colorFamily)} {...register('colorFamily')}>
                  {COLOR_FAMILIES.map((colour) => (
                    <option key={colour} value={colour}>
                      {colour}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Pattern" htmlFor="pattern" required error={errors.pattern?.message}>
                <Select id="pattern" invalid={Boolean(errors.pattern)} {...register('pattern')}>
                  {PATTERNS.map((pattern) => (
                    <option key={pattern} value={pattern}>
                      {pattern}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field label="Material" htmlFor="material" error={errors.material?.message} optionalLabel="optional">
                <Input id="material" placeholder="e.g. 100% cotton" {...register('material')} />
              </Field>

              <Field label="Brand" htmlFor="brand" error={errors.brand?.message} optionalLabel="optional">
                <Input id="brand" placeholder="e.g. Uniqlo" {...register('brand')} />
              </Field>

              <Field label="Size" htmlFor="size" error={errors.size?.message} optionalLabel="optional">
                <Input id="size" placeholder="e.g. M" {...register('size')} />
              </Field>

              <div className="sm:col-span-2">
                <span className="field-label">
                  Style tags <span className="text-[#B4453A]">*</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_TAGS.map((style) => (
                    <Chip
                      key={style}
                      active={styleTags.includes(style)}
                      onClick={() =>
                        setStyleTags((current) =>
                          current.includes(style)
                            ? current.filter((value) => value !== style)
                            : [...current, style],
                        )
                      }
                    >
                      {styleTags.includes(style) && <Check className="h-3 w-3" aria-hidden />}
                      {style}
                    </Chip>
                  ))}
                </div>
                {errors.style && (
                  <p className="field-error" role="alert">
                    {errors.style.message as string}
                  </p>
                )}
              </div>

              <Field label="Notes" htmlFor="notes" error={errors.notes?.message} optionalLabel="optional" className="sm:col-span-2">
                <Textarea id="notes" rows={3} placeholder="Anything worth remembering about this piece" {...register('notes')} />
              </Field>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="ghost" onClick={() => navigate('/app/wardrobe')}>
                Cancel
              </Button>
              <Button type="submit" loading={mutation.isPending} loadingLabel="Saving item…">
                <Save className="h-4 w-4" aria-hidden />
                Save to wardrobe
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
}
